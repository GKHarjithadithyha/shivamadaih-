Photo classification

Open Review.cmd to check the copies in Classified. Needs Review comes first.
Use the arrows to browse. Click a category to file the current copy and advance.
Keep report.csv closed while reviewing. The final_category column tracks corrections.
predicted_category retains the initial decision. confidence is the relative CLIP
score for top_match, not a calibrated probability. Scores below 0.60 go to
Needs Review. Mixed scenes and posed groups may need human judgment.

Classify.cmd runs local CLIP ViT-B/32 on the CPU in batches of eight with a
progress bar. It reads images/ if present, otherwise this directory, top level only.
Use a fresh Classified folder if replacing the input set. Existing copies keep
their folder on reruns. The verification step compares every output byte with
the original. Keep .venv and model here. No paid API or image upload is used.
The model files came from https://huggingface.co/Xenova/clip-vit-base-patch32
under onnx/vision_model_quantized.onnx, onnx/text_model_quantized.onnx
and tokenizer.json. Place all three directly inside model/.

Run .venv\Scripts\python.exe classify.py --pilot for a 20-image test in Pilot.
inventory.csv records the source file formats. Some extensions are misleading.
Review.cmd opens the actual image contents regardless of extension.
