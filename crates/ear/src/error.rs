use thiserror::Error;

pub type Result<T, E = Error> = std::result::Result<T, E>;

#[derive(Debug, Error)]
pub enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    /// The model file is not the network this ear expects.
    #[error("the model is not shaped as expected: {0}")]
    Graph(String),
    /// ONNX Runtime refused to load or run the model.
    #[error("the model did not run: {0}")]
    Runtime(String),
    /// Stored bytes are not a print.
    #[error("a print is {expected} bytes of finite numbers; got {got} bytes")]
    PrintBytes { expected: usize, got: usize },
}
