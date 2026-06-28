# Vizzy Chat Prototype

A Python-based prototype for a conversational creative interface using Streamlit.

## What it does
- Provides a ChatGPT-style prompt input
- Generates mock visual outputs for home and business use cases
- Displays creative output cards with placeholder imagery
- Supports iterative refinement in a session

## Setup

1. Create a virtual environment:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the app:
   ```bash
   streamlit run app.py
   ```

## Notes
- This prototype uses `Pillow` to create visual placeholders.
- The chat flow is mock-driven, so you can extend it later with real AI/image APIs.
