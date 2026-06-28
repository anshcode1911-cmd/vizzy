import random
from io import BytesIO

import numpy as np
import streamlit as st
from PIL import Image, ImageDraw, ImageFont

st.set_page_config(page_title="Vizzy Chat", layout="wide")

DEFAULT_PROMPT = "Ask Vizzy Chat to create something visual, narrative, or experiential."

HOME_EXAMPLES = [
    "Paint something that feels like how my last year felt.",
    "Turn this photo into a renaissance-style artwork.",
    "Create a dreamlike version of this memory.",
    "Make a vision board with my goals for the next 3 years.",
    "Generate a story for my kids, then visualize it scene by scene.",
]

BUSINESS_EXAMPLES = [
    "Create premium-looking visuals for this product without making it feel expensive.",
    "Design a seasonal ambiance for evenings.",
    "Generate signage for a slow-moving item.",
    "Create an Apple-esque product video loop.",
    "Generate a brand-themed artwork using our values and colors.",
]

OUTPUT_STYLES = [
    "dreamlike collage",
    "warm illustration",
    "elegant poster",
    "storybook scene",
    "premium marketing visual",
    "abstract moodboard",
]


def init_session():
    if "messages" not in st.session_state:
        st.session_state.messages = []
    if "history" not in st.session_state:
        st.session_state.history = []


def create_placeholder_image(text: str, width: int = 640, height: int = 360) -> Image.Image:
    base = Image.new("RGB", (width, height), color=(30, 30, 40))
    draw = ImageDraw.Draw(base)

    gradient = Image.new("RGB", (width, height), color=0)
    grad_data = np.zeros((height, width, 3), dtype=np.uint8)
    top = np.array([random.randint(30, 70), random.randint(80, 130), random.randint(140, 200)])
    bottom = np.array([random.randint(160, 210), random.randint(90, 130), random.randint(40, 90)])
    for y in range(height):
        ratio = y / height
        grad_data[y, :, :] = (top * (1 - ratio) + bottom * ratio).astype(np.uint8)
    gradient = Image.fromarray(grad_data)
    base = Image.blend(base, gradient, alpha=0.85)

    overlay = Image.new("RGBA", base.size, (0, 0, 0, 100))
    base.paste(overlay, (0, 0), overlay)

    try:
        font = ImageFont.truetype("arial.ttf", size=30)
    except OSError:
        font = ImageFont.load_default()

    text = text.strip()
    lines = []
    while text:
        line = text[:28]
        if len(text) > 28 and " " in line:
            line = line[: line.rfind(" ")]
        lines.append(line)
        text = text[len(line) :].strip()
    y = 90
    for line in lines[:4]:
        draw.text((40, y), line, fill=(255, 255, 255), font=font)
        y += 40

    return base


def generate_vizzy_response(prompt: str, flow: str) -> dict:
    prompt = prompt.strip()
    style = random.choice(OUTPUT_STYLES)
    domain = "Home" if flow == "Home" else "Business"
    narrative = "".join(
        [
            "A visual concept that blends emotion, storytelling, and aesthetic clarity.",
            " Use the prompt to create layered artwork that feels personal and polished.",
        ]
    )

    outputs = []
    for index in range(3):
        title = f"{domain} output #{index + 1}"
        subtitle = f"{style.capitalize()} version for your {flow.lower()} use case."
        caption = (
            f"Prompt: '{prompt}' — created for {domain.lower()} users with a {style} approach."
        )
        image = create_placeholder_image(f"{flow} {index+1}: {style}")
        outputs.append({"title": title, "subtitle": subtitle, "caption": caption, "image": image})

    response_text = (
        f"Vizzy Chat has generated 3 creative directions for your {flow.lower()} request. "
        f"You can refine any output by updating your prompt."
    )
    return {"response": response_text, "outputs": outputs, "narrative": narrative}


def inject_styles():
    st.markdown(
        """
        <style>
        .stApp {
            background: linear-gradient(135deg, #111827 0%, #1f2937 35%, #111827 100%);
            color: #fafafa;
        }
        .hero-card, .output-card, .chat-box, .feature-card {
            border-radius: 24px;
            background: rgba(15, 23, 42, 0.92);
            box-shadow: 0 20px 45px rgba(0, 0, 0, 0.35);
            border: 1px solid rgba(148, 163, 184, 0.16);
            padding: 24px;
        }
        .hero-card h1, .hero-card h2, .feature-card h3, .output-card h4 {
            color: #f8fafc;
        }
        .hero-caption, .feature-card p, .chat-box p, .output-card p {
            color: #cbd5e1;
        }
        .vizzy-button {
            background: linear-gradient(90deg, #4f46e5 0%, #22d3ee 100%);
            color: white;
            border-radius: 999px;
            padding: 12px 22px;
            text-decoration: none;
        }
        </style>
        """,
        unsafe_allow_html=True,
    )


def render_chat_message(message: dict):
    if message["role"] == "user":
        st.markdown(
            f"<div class='chat-box'><strong>You:</strong> {message['text']}</div>",
            unsafe_allow_html=True,
        )
    else:
        st.markdown(
            f"<div class='chat-box'><strong>Vizzy Chat:</strong> {message['text']}</div>",
            unsafe_allow_html=True,
        )


def render_outputs(outputs: list):
    cols = st.columns(3, gap="large")
    for col, output in zip(cols, outputs):
        with col:
            st.markdown("<div class='output-card'>", unsafe_allow_html=True)
            st.image(output["image"], use_column_width=True)
            st.markdown(f"<h4>{output['title']}</h4>", unsafe_allow_html=True)
            st.markdown(f"<p>{output['subtitle']}</p>", unsafe_allow_html=True)
            st.markdown(f"<p style='font-size:0.9rem; color:#94a3b8;'>{output['caption']}</p>", unsafe_allow_html=True)
            st.markdown(
                "<div style='display:flex;gap:10px;margin-top:12px;'>"
                "<span class='vizzy-button'>Refine</span>"
                "<span class='vizzy-button' style='background:rgba(255,255,255,0.12);color:#f8fafc;'>Save</span>"
                "</div>",
                unsafe_allow_html=True,
            )
            st.markdown("</div>", unsafe_allow_html=True)


def main():
    inject_styles()
    init_session()

    st.sidebar.title("Vizzy Chat")
    flow = st.sidebar.radio("Creative mode", ["Home", "Business"])
    st.sidebar.markdown("#### Starter prompts")
    examples = HOME_EXAMPLES if flow == "Home" else BUSINESS_EXAMPLES
    for example in examples:
        if st.sidebar.button(example, key=example):
            st.session_state.prompt = example

    st.sidebar.markdown("---")
    st.sidebar.markdown(
        "Use the chat to create visuals, stories, posters, and branded content in a single workflow."
    )
    st.sidebar.markdown("---")
    st.sidebar.markdown(
        "Built with Python, Streamlit, and visual mock generation. Refresh to reset the session."
    )

    header_col1, header_col2 = st.columns([2, 1])
    with header_col1:
        st.markdown("<div class='hero-card'>", unsafe_allow_html=True)
        st.markdown("<h1>Vizzy Chat</h1>", unsafe_allow_html=True)
        st.markdown(
            "<h2>Your conversational creative co-pilot for images, stories, and branded experiences.</h2>",
            unsafe_allow_html=True,
        )
        st.markdown(
            "<p class='hero-caption'>Type or speak your idea, then watch Vizzy Chat generate multiple visual directions and narrative concepts.</p>"
            "<p class='hero-caption'>Iterate instantly, keep your style memory, and create content both for home life and business campaigns.</p>",
            unsafe_allow_html=True,
        )
        st.markdown("</div>", unsafe_allow_html=True)

    with header_col2:
        st.markdown("<div class='feature-card'>", unsafe_allow_html=True)
        st.markdown("<h3>Why Vizzy Chat?</h3>", unsafe_allow_html=True)
        st.markdown("<p>• Conversational creative workflow</p>", unsafe_allow_html=True)
        st.markdown("<p>• Multi-output visual exploration</p>", unsafe_allow_html=True)
        st.markdown("<p>• Home + business modes</p>", unsafe_allow_html=True)
        st.markdown("<p>• Instant refinement and reuse</p>", unsafe_allow_html=True)
        st.markdown("</div>", unsafe_allow_html=True)

    prompt_col, preview_col = st.columns([3, 1], gap="large")
    with prompt_col:
        st.markdown("<div class='hero-card'>", unsafe_allow_html=True)
        st.markdown("<h3>Start a creative prompt</h3>", unsafe_allow_html=True)
        prompt_input = st.text_area(
            "What do you want Vizzy Chat to create?",
            value=st.session_state.get("prompt", DEFAULT_PROMPT),
            height=130,
        )
        submit = st.button("Generate")
        st.markdown("</div>", unsafe_allow_html=True)

    with preview_col:
        st.markdown("<div class='feature-card'>", unsafe_allow_html=True)
        st.markdown(f"<h3>Mode</h3><p>{flow} creative flow</p>", unsafe_allow_html=True)
        st.markdown("<h3>History</h3>", unsafe_allow_html=True)
        st.markdown(f"<p>{len(st.session_state.history)} session(s) created</p>", unsafe_allow_html=True)
        st.markdown("</div>", unsafe_allow_html=True)

    if submit and prompt_input.strip():
        st.session_state.messages.append({"role": "user", "text": prompt_input})
        result = generate_vizzy_response(prompt_input, flow)
        st.session_state.messages.append({"role": "assistant", "text": result["response"]})
        st.session_state.history.append(result)
        st.session_state.prompt = prompt_input

    if st.session_state.history:
        for index, item in enumerate(st.session_state.history[::-1], start=1):
            st.markdown("<div class='hero-card'>", unsafe_allow_html=True)
            st.markdown(f"<h3>Session {len(st.session_state.history) - index + 1}</h3>", unsafe_allow_html=True)
            render_chat_message({"role": "assistant", "text": item["response"]})
            st.markdown(f"<p class='hero-caption'>{item['narrative']}</p>", unsafe_allow_html=True)
            render_outputs(item["outputs"])
            st.markdown("</div>", unsafe_allow_html=True)
            st.markdown("---")
    else:
        st.markdown("<div class='hero-card'><h3>Ready to create?</h3><p class='hero-caption'>Try one of the starter prompts or enter your own creative direction to begin.</p></div>", unsafe_allow_html=True)


if __name__ == "__main__":
    main()
