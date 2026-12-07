//! A small JSON Schema check, for the strict shapes the app asks for: types
//! (one or several), `enum`, `anyOf`, object `properties` / `required` /
//! `additionalProperties: false`, and array `items`. Providers constrain
//! their output to the schema too, but a local model or a compatible server
//! may not — so every answer is checked here before anything reads it.

use serde_json::Value;

/// `Ok` when `value` has the shape `schema` describes; else where it does not.
pub fn validate(schema: &Value, value: &Value) -> Result<(), String> {
    check(schema, value, "$")
}

fn check(schema: &Value, value: &Value, at: &str) -> Result<(), String> {
    if let Some(options) = schema.get("anyOf").and_then(Value::as_array) {
        return if options.iter().any(|one| check(one, value, at).is_ok()) {
            Ok(())
        } else {
            Err(format!("{at}: none of the allowed shapes"))
        };
    }
    if let Some(allowed) = schema.get("enum").and_then(Value::as_array)
        && !allowed.contains(value)
    {
        return Err(format!("{at}: not one of the allowed values"));
    }
    match schema.get("type") {
        Some(Value::String(kind)) if !is(kind, value) => {
            return Err(format!("{at}: not {kind}"));
        }
        Some(Value::Array(kinds))
            if !kinds
                .iter()
                .filter_map(Value::as_str)
                .any(|kind| is(kind, value)) =>
        {
            return Err(format!("{at}: none of the allowed types"));
        }
        _ => {}
    }
    if let Value::Object(fields) = value {
        let properties = schema.get("properties").and_then(Value::as_object);
        if let Some(required) = schema.get("required").and_then(Value::as_array) {
            for name in required.iter().filter_map(Value::as_str) {
                if !fields.contains_key(name) {
                    return Err(format!("{at}.{name}: missing"));
                }
            }
        }
        let closed = schema.get("additionalProperties") == Some(&Value::Bool(false));
        for (name, inner) in fields {
            match properties.and_then(|known| known.get(name)) {
                Some(shape) => check(shape, inner, &format!("{at}.{name}"))?,
                None if closed => return Err(format!("{at}.{name}: not expected")),
                None => {}
            }
        }
    }
    if let (Value::Array(items), Some(shape)) = (value, schema.get("items")) {
        for (index, item) in items.iter().enumerate() {
            check(shape, item, &format!("{at}[{index}]"))?;
        }
    }
    Ok(())
}

fn is(kind: &str, value: &Value) -> bool {
    match kind {
        "object" => value.is_object(),
        "array" => value.is_array(),
        "string" => value.is_string(),
        "boolean" => value.is_boolean(),
        "null" => value.is_null(),
        "number" => value.is_number(),
        "integer" => {
            value.is_i64() || value.is_u64() || value.as_f64().is_some_and(|n| n.fract() == 0.0)
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn shape() -> Value {
        json!({
            "type": "object",
            "properties": {
                "hard": { "type": "number" },
                "activity": { "anyOf": [
                    { "type": "string", "enum": ["work", "sleep"] },
                    { "type": "null" }
                ] },
                "tags": { "type": "array", "items": { "type": "string" } },
                "n": { "type": "integer" }
            },
            "required": ["hard", "activity", "tags", "n"],
            "additionalProperties": false
        })
    }

    #[test]
    fn takes_an_answer_of_the_asked_shape() {
        let answer = json!({ "hard": -0.5, "activity": null, "tags": ["rain"], "n": 3 });
        assert_eq!(validate(&shape(), &answer), Ok(()));
        let answer = json!({ "hard": 1, "activity": "sleep", "tags": [], "n": 2.0 });
        assert_eq!(validate(&shape(), &answer), Ok(()));
    }

    #[test]
    fn refuses_anything_else() {
        let cases = [
            json!({ "hard": "a lot", "activity": null, "tags": [], "n": 1 }),
            json!({ "hard": 0, "activity": "dancing", "tags": [], "n": 1 }),
            json!({ "hard": 0, "activity": null, "tags": [1], "n": 1 }),
            json!({ "hard": 0, "activity": null, "tags": [], "n": 1.5 }),
            json!({ "activity": null, "tags": [], "n": 1 }),
            json!({ "hard": 0, "activity": null, "tags": [], "n": 1, "extra": true }),
            json!(["not", "an", "object"]),
        ];
        for answer in cases {
            assert!(validate(&shape(), &answer).is_err(), "{answer}");
        }
    }

    #[test]
    fn says_where_it_broke() {
        let answer = json!({ "hard": 0, "activity": null, "tags": ["a", 2], "n": 1 });
        assert_eq!(
            validate(&shape(), &answer),
            Err("$.tags[1]: not string".into())
        );
    }
}
