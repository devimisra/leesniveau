from pathlib import Path
import pandas as pd

DATA_OUT = Path(__file__).resolve().parent.parent / "data" / "local_elg_cefr_nl.json"


def main() -> None:
    print("Downloading dataset from Hugging Face...")
    df = pd.read_json("hf://datasets/UniversalCEFR/elg_cefr_nl/elg-cefr-nl.json")
    print(f"Loaded {len(df)} Dutch texts.")

    DATA_OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_json(DATA_OUT, orient="records")
    print(f"Saved local copy to: {DATA_OUT}")


if __name__ == "__main__":
    main()