# Security

Updrift runs entirely on your runner/machine. It reads dependency manifests and import statements locally; the only data sent out is dependency names used as [Exa](https://exa.ai) search queries, authenticated with your own API key.

Your Exa key is read from the action input / `EXA_API_KEY` environment variable and is never logged or written to the report.

Found a vulnerability? Open a private security advisory on this repository or an issue with minimal detail and we'll follow up.
