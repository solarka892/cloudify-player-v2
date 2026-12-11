//! The network itself, run with ONNX Runtime on the CPU (feature `model`).

use std::path::Path;
use std::sync::{Mutex, PoisonError};
use std::time::Instant;

use ort::environment::Environment;
use ort::session::Session;
use ort::session::builder::GraphOptimizationLevel;
use ort::value::{TensorElementType, TensorRef, ValueType};

use crate::error::{Error, Result};
use crate::known::{KnownModel, heard_by, identify};
use crate::mel::{FRAMES, LogMel, MELS};
use crate::print::{DIMENSIONS, Print};
use crate::windows::windows;

const INPUT: &str = "input_features";
const OUTPUT: &str = "audio_embeds";
/// Music is playing while the ear listens: it takes no more than two cores.
const THREADS: usize = 2;

/// ONNX Runtime allows one environment per process, and for good: making a
/// second fails even after the first is gone. So it is made with the first
/// ear and kept, and every ear after it (another model, or the same one
/// opened again) shares it.
static ENVIRONMENT: Mutex<Option<Environment>> = Mutex::new(None);

fn environment() -> Result<Environment> {
    let mut kept = ENVIRONMENT.lock().unwrap_or_else(PoisonError::into_inner);
    if let Some(environment) = kept.as_ref() {
        return Ok(environment.clone());
    }
    let made = ort::init()
        .with_name("cloudify-ear")
        .build()
        .map_err(runtime)?;
    *kept = Some(made.clone());
    Ok(made)
}

/// A loaded network that turns audio into prints. Hearing takes `&mut self`
/// and blocks for a while: keep it behind a mutex and call it from a
/// blocking task (`tokio::task::spawn_blocking`).
pub struct Ear {
    session: Session,
    id: String,
    known: Option<&'static KnownModel>,
    front: LogMel,
    /// Seconds it took to open, for the curious.
    opened_in: f64,
}

impl std::fmt::Debug for Ear {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Ear")
            .field("id", &self.id)
            .finish_non_exhaustive()
    }
}

impl Ear {
    /// Loads the model and checks that it takes `input_features`
    /// `[batch, 1, 1001, 64]` and gives `audio_embeds` `[batch, 512]`.
    pub fn open(path: &Path) -> Result<Self> {
        let started = Instant::now();
        if !path.is_file() {
            return Err(Error::Io(std::io::Error::new(
                std::io::ErrorKind::NotFound,
                format!("no model at {}", path.display()),
            )));
        }
        let environment = environment()?;
        let session = Session::builder(&environment)
            .map_err(runtime)?
            .with_optimization_level(GraphOptimizationLevel::Level3)
            .map_err(runtime)?
            .with_intra_threads(THREADS)
            .map_err(runtime)?
            .with_inter_threads(1)
            .map_err(runtime)?
            .commit_from_file(path)
            .map_err(runtime)?;
        check(&session)?;
        let (id, known) = identify(path);
        Ok(Self {
            session,
            id,
            known,
            front: LogMel::new(),
            opened_in: started.elapsed().as_secs_f64(),
        })
    }

    /// The model's id: a known one's, or the file's stem.
    pub fn id(&self) -> &str {
        &self.id
    }

    pub fn known(&self) -> Option<&'static KnownModel> {
        self.known
    }

    /// What is stored with each print this ear makes (see [`heard_by`]).
    pub fn by(&self) -> String {
        heard_by(&self.id)
    }

    pub fn opened_in(&self) -> f64 {
        self.opened_in
    }

    /// The print of mono samples at any rate: up to three ten-second windows,
    /// each heard on its own and made unit length, then their mean. `None`
    /// when there is nothing worth hearing (silence, under a second).
    pub fn hear(&mut self, samples: &[f32], rate: u32) -> Result<Option<Print>> {
        let mut heard = Vec::new();
        for window in windows(samples, rate) {
            // One window at a time: the 8-bit model scales its numbers by
            // what is in the batch, so a window's print would otherwise
            // depend on its neighbours.
            let picture = self.front.picture(&window);
            if let Some(print) = Print::from_raw(&self.run(&picture, 1)?[0]) {
                heard.push(print);
            }
        }
        Ok(Print::mean(&heard))
    }

    /// The network's raw output for `count` pictures laid end to end, each
    /// `[FRAMES][MELS]`: one row of 512 numbers per picture, not normalized.
    pub fn embed(&mut self, pictures: &[f32], count: usize) -> Result<Vec<Vec<f32>>> {
        self.run(pictures, count)
    }

    fn run(&mut self, pictures: &[f32], count: usize) -> Result<Vec<Vec<f32>>> {
        if pictures.len() != count * FRAMES * MELS || count == 0 {
            return Err(Error::Graph(format!(
                "{} numbers are not {count} pictures",
                pictures.len()
            )));
        }
        let input =
            TensorRef::from_array_view(([count, 1, FRAMES, MELS], pictures)).map_err(runtime)?;
        let outputs = self
            .session
            .run(ort::inputs![INPUT => input])
            .map_err(runtime)?;
        let (shape, values) = outputs[OUTPUT]
            .try_extract_tensor::<f32>()
            .map_err(runtime)?;
        if shape.len() != 2 || shape[0] as usize != count || shape[1] as usize != DIMENSIONS {
            return Err(Error::Graph(format!(
                "{OUTPUT} came back as {shape:?}, not [{count}, {DIMENSIONS}]"
            )));
        }
        Ok(values
            .as_chunks::<DIMENSIONS>()
            .0
            .iter()
            .map(|row| row.to_vec())
            .collect())
    }
}

/// The graph's input and output by name, type and shape. A dynamic size
/// (−1) is accepted wherever a number is expected.
fn check(session: &Session) -> Result<()> {
    let tensor = |outlets: &[ort::value::Outlet], name: &str, want: &[i64]| -> Result<()> {
        let outlet = outlets
            .iter()
            .find(|outlet| outlet.name() == name)
            .ok_or_else(|| {
                let names: Vec<&str> = outlets.iter().map(|o| o.name()).collect();
                Error::Graph(format!("no {name} (has {names:?})"))
            })?;
        let ValueType::Tensor { ty, shape, .. } = outlet.dtype() else {
            return Err(Error::Graph(format!("{name} is not a tensor")));
        };
        let fits = *ty == TensorElementType::Float32
            && shape.len() == want.len()
            && shape
                .iter()
                .zip(want)
                .all(|(&got, &want)| got == -1 || want == -1 || got == want);
        if fits {
            Ok(())
        } else {
            Err(Error::Graph(format!(
                "{name} is {ty:?} {shape:?}, not float32 {want:?}"
            )))
        }
    };
    tensor(
        session.inputs(),
        INPUT,
        &[-1, 1, FRAMES as i64, MELS as i64],
    )?;
    tensor(session.outputs(), OUTPUT, &[-1, DIMENSIONS as i64])?;
    if session.inputs().len() != 1 {
        return Err(Error::Graph(format!(
            "it wants {} inputs, not one",
            session.inputs().len()
        )));
    }
    Ok(())
}

fn runtime(error: impl std::fmt::Display) -> Error {
    Error::Runtime(error.to_string())
}
