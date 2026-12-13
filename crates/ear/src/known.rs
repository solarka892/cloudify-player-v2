//! The networks this ear knows, and the version of its listening.

use std::path::Path;

/// Raised when the front-end or the choice of windows changes; older prints
/// are heard again.
pub const EAR_VERSION: u32 = 1;

/// A model file this ear knows: where it comes from and how to check it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct KnownModel {
    /// Short and stable: written with every print.
    pub id: &'static str,
    /// The file's name in the app's `ear` folder.
    pub file: &'static str,
    pub sha256: &'static str,
    pub bytes: u64,
    /// Where it is downloaded from, at a pinned revision.
    pub url: &'static str,
    pub licence: &'static str,
}

/// Every model known. All share CLAP's front-end and give 512 numbers.
pub const KNOWN_MODELS: &[KnownModel] = &[KnownModel {
    // The audio half of LAION CLAP `laion/clap-htsat-unfused`, exported to
    // ONNX and quantized to 8 bits by Xenova.
    id: "clap-htsat-unfused.q8",
    file: "clap-htsat-unfused.q8.onnx",
    sha256: "3fcff2c8824e7bcb83a983f2a49edab3b60cbcf4872ac70efee517355173bd1f",
    bytes: 34_301_667,
    url: "https://huggingface.co/Xenova/clap-htsat-unfused/resolve/c28f2883575e590e04d3146ff0713c2448d691ba/onnx/audio_model_quantized.onnx",
    licence: "Apache-2.0",
}];

/// The known model by its id.
pub fn known_model(id: &str) -> Option<&'static KnownModel> {
    KNOWN_MODELS.iter().find(|model| model.id == id)
}

/// Which model a file is: the known one by its file name, else "unknown",
/// with the file's stem as its id.
pub fn identify(path: &Path) -> (String, Option<&'static KnownModel>) {
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or_default();
    if let Some(model) = KNOWN_MODELS.iter().find(|model| model.file == name) {
        return (model.id.to_owned(), Some(model));
    }
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty())
        .unwrap_or("unknown");
    (stem.to_owned(), None)
}

/// What is stored with every print: the model and the ear's version, e.g.
/// `clap-htsat-unfused.q8/1`. Prints with different marks are not compared.
pub fn heard_by(model_id: &str) -> String {
    format!("{model_id}/{EAR_VERSION}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn knows_a_model_by_its_file_name() {
        let (id, known) = identify(Path::new("/x/ear/clap-htsat-unfused.q8.onnx"));
        assert_eq!(id, "clap-htsat-unfused.q8");
        assert_eq!(known.unwrap().bytes, 34_301_667);
        assert_eq!(known_model(&id), known);
        assert_eq!(
            identify(Path::new("/x/other-model.onnx")),
            ("other-model".into(), None)
        );
        assert_eq!(
            heard_by(&id),
            format!("clap-htsat-unfused.q8/{EAR_VERSION}")
        );
    }

    #[test]
    fn known_models_are_pinned() {
        for model in KNOWN_MODELS {
            assert_eq!(model.sha256.len(), 64);
            assert!(model.url.starts_with("https://") && model.url.contains("/resolve/"));
            assert!(
                model
                    .url
                    .rsplit('/')
                    .nth(2)
                    .is_some_and(|rev| rev.len() == 40 || rev == "onnx")
            );
        }
    }
}
