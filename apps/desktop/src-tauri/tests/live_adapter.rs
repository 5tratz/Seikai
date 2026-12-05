//! Machine-local adapter check.
//!
//! Runs against the real Stardew Valley save when one exists, and skips quietly
//! otherwise, so the suite stays green on machines without the game.

use seikai_lib::adapters;

#[test]
fn stardew_adapter_reads_the_local_save_when_present() {
    let adapter = adapters::for_appid(413_150).expect("adapter registered");

    let status = adapter.status();
    if !status.available {
        eprintln!("skipping: {}", status.detail);
        return;
    }

    println!("reading {}", status.save_path.unwrap_or_default());

    let samples = adapter.read().expect("read the save");
    assert_eq!(samples.len(), 9, "one sample per declared rule");

    // Every sample must be a real number with a positive target.
    for sample in &samples {
        assert!(sample.current >= 0.0, "{} is negative", sample.api_name);
        assert!(sample.target > 0.0, "{} has no target", sample.api_name);
        assert!(sample.unit.is_some(), "{} has no unit", sample.api_name);
    }

    // A freshly created farm legitimately has every counter at zero, so this test
    // does not demand non-zero values; value extraction is covered by the fixture
    // in `adapters::stardew`. What it proves is that the real save is found,
    // parsed, and yields one sample per declared rule.
    let money = samples
        .iter()
        .find(|sample| sample.api_name == "0")
        .expect("money rule");
    println!(
        "money={} fish={} mine={}",
        money.current,
        samples
            .iter()
            .find(|sample| sample.api_name == "27")
            .map(|sample| sample.current)
            .unwrap_or_default(),
        samples
            .iter()
            .find(|sample| sample.api_name == "Achievement_TheBottom")
            .map(|sample| sample.current)
            .unwrap_or_default()
    );
}
