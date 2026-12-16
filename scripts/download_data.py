from pathlib import Path
import pandas as pd
from huggingface_hub import hf_hub_download

DATA_OUT = Path(__file__).resolve().parent.parent / "data" / "local_elg_cefr_nl.json"


def main() -> None:
    print("Downloading dataset from Hugging Face...")
    path = hf_hub_download(
        repo_id="UniversalCEFR/elg_cefr_nl", repo_type="dataset",
        filename="elg-cefr-nl.json", revision="b2c4fed830491f55ff033d924590003053bab573",
    )
    df = pd.read_json(path)
    print(f"Loaded {len(df)} Dutch texts.")

    DATA_OUT.parent.mkdir(parents=True, exist_ok=True)
    df.to_json(DATA_OUT, orient="records")
    print(f"Saved local copy to: {DATA_OUT}")


if __name__ == "__main__":
    main()
