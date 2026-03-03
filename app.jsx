import { useState, useRef, useEffect, useCallback } from "react";

const THEMES = [
    { id: "ocean", name: "Ocean", primary: "#0066FF", secondary: "#0EA5E9", bg: "#F0F7FF", accent: "#003d99", surface: "#ffffff", text: "#0f172a", muted: "#64748b" },
    { id: "forest", name: "Forest", primary: "#059669", secondary: "#10b981", bg: "#F0FDF4", accent: "#065f46", surface: "#ffffff", text: "#0f172a", muted: "#64748b" },
    { id: "ember", name: "Ember", primary: "#DC2626", secondary: "#F97316", bg: "#FFF5F5", accent: "#991b1b", surface: "#ffffff", text: "#0f172a", muted: "#64748b" },
    { id: "violet", name: "Violet", primary: "#7C3AED", secondary: "#A78BFA", bg: "#F5F3FF", accent: "#5b21b6", surface: "#ffffff", text: "#0f172a", muted: "#64748b" },
    { id: "slate", name: "Slate", primary: "#334155", secondary: "#64748b", bg: "#F8FAFC", accent: "#0f172a", surface: "#ffffff", text: "#0f172a", muted: "#64748b" },
    { id: "midnight", name: "Midnight", primary: "#818CF8", secondary: "#6366F1", bg: "#0F0F1A", accent: "#C7D2FE", surface: "#1a1a2e", text: "#E2E8F0", muted: "#94A3B8" },
];
const FONTS = [
    { id: "system", name: "System Default", family: "'DM Sans', -apple-system, sans-serif" },
    { id: "serif", name: "Editorial Serif", family: "'Source Serif 4', Georgia, serif" },
    { id: "mono", name: "Technical Mono", family: "'JetBrains Mono', monospace" },
];
const TEMPLATES = [
    { id: "onboarding", icon: "🚀", name: "Employee Onboarding", desc: "Welcome, policies, tools setup, team intro.", sections: 3 },
    { id: "compliance", icon: "⚖️", name: "Compliance Training", desc: "Legal requirements, scenarios, certification quiz.", sections: 4 },
    { id: "product", icon: "📦", name: "Product Training", desc: "Feature walkthroughs, demos, knowledge checks.", sections: 3 },
    { id: "leadership", icon: "🌟", name: "Leadership Essentials", desc: "Core skills, coaching, feedback, decision-making.", sections: 5 },
    { id: "security", icon: "🔒", name: "Cybersecurity Basics", desc: "Threats, best practices, phishing quiz.", sections: 4 },
    { id: "sales", icon: "💼", name: "Sales Enablement", desc: "Pitch decks, objection handling, CRM usage.", sections: 4 },
];

let _uid = 300;
const uid = () => `b${_uid++}`;
const wait = ms => new Promise(r => setTimeout(r, ms));

// ── Groq API call ──────────────────────────────────────────
async function askGroq(systemPrompt, userContent) {
    const API_KEY = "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";
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userContent }
            ],
            temperature: 0.7,
            max_tokens: 2048
        }),
    });
    const data = await res.json();
    if (data.error) {
        console.error("Groq API Error:", data.error);
        throw new Error(data.error.message || "Groq API Error");
    }
    return data.choices?.[0]?.message?.content || "";
}

async function askGroqJSON(systemPrompt, userContent) {
    const text = await askGroq(systemPrompt + "\n\nRespond ONLY with valid JSON. No markdown, no explanation.", userContent);
    const clean = text.replace(/```json|```/g, "").trim();
    return JSON.parse(clean);
}

// ── Block factories ───────────────────────────────────────
const mkBlock = {
    heading: c => ({ id: uid(), type: "heading", content: c || "New Heading", level: 2 }),
    text: c => ({ id: uid(), type: "text", content: c || "Enter text…" }),
    callout: c => ({ id: uid(), type: "callout", style: "info", content: c || "Callout text." }),
    objectives: items => ({ id: uid(), type: "objectives", title: "Learning Objectives", items: items || ["Objective 1", "Objective 2"] }),
    flashcards: items => ({ id: uid(), type: "flashcards", items: items || [{ front: "Q?", back: "A." }] }),
    "quiz-intro": (t, d) => ({ id: uid(), type: "quiz-intro", title: t || "Quiz", description: d || "Test your knowledge.", questions: 3, passing: 80 }),
    "quiz-question": (q, opts, ci, ex) => ({ id: uid(), type: "quiz-question", question: q, options: opts, correct: ci, explanation: ex }),
    "knowledge-check": () => ({ id: uid(), type: "knowledge-check", question: "New question?", options: ["A", "B", "C", "D"], correct: 0, feedback: { correct: "Correct!", incorrect: "Try again." } }),
    tabs: items => ({ id: uid(), type: "tabs", items: items || [{ label: "Tab 1", icon: "📋", content: "Content 1." }, { label: "Tab 2", icon: "📌", content: "Content 2." }] }),
    accordion: items => ({ id: uid(), type: "accordion", items: items || [{ title: "Section 1", content: "Content." }] }),
    process: steps => ({ id: uid(), type: "process", title: "Steps", steps: steps || [{ title: "Step 1", desc: "Desc." }] }),
    "labeled-graphic": items => ({ id: uid(), type: "labeled-graphic", title: "Key Concepts", items: items || [{ label: "Concept", desc: "Desc." }] }),
    "numbered-list": items => ({ id: uid(), type: "numbered-list", title: "List", items: items || [{ title: "Item 1", desc: "Desc." }] }),
    continue: () => ({ id: uid(), type: "continue" }),
    hero: (c, s) => ({ id: uid(), type: "hero", content: c || "Hero Title", subtitle: s || "Subtitle." }),
    image: () => ({ id: uid(), type: "image" }),
    video: () => ({ id: uid(), type: "video" }),
    embed: () => ({ id: uid(), type: "embed" }),
    divider: () => ({ id: uid(), type: "divider" }),
    spacer: () => ({ id: uid(), type: "spacer" }),
};

const MOCK_COURSE = {
    title: "Machine Learning Fundamentals",
    sections: [
        {
            id: "s1", title: "Getting Started", icon: "🚀", lessons: [
                {
                    id: "l1", title: "Welcome & Overview", type: "lesson", duration: 5, blocks: [
                        { id: "b1", type: "hero", content: "Welcome to Machine Learning Fundamentals", subtitle: "Master the concepts that power modern AI — no code required." },
                        { id: "b2", type: "text", content: "This course will take you from zero to confident in machine learning concepts. You'll learn what ML is, how it works, and how to evaluate models — all without needing to write code.\n\nBy the end, you'll be able to have informed conversations with data scientists, evaluate ML proposals, and understand when ML is (and isn't) the right solution." },
                        { id: "b3", type: "objectives", title: "What You'll Learn", items: ["Understand core ML concepts and terminology", "Learn the major algorithm families", "Master model evaluation techniques", "Apply ML thinking to real product decisions"] },
                        { id: "b4", type: "callout", style: "info", content: "This course is designed for non-technical professionals. No prior programming experience is needed." },
                    ]
                },
                {
                    id: "l2", title: "What is Machine Learning?", type: "lesson", duration: 8, blocks: [
                        { id: "b5", type: "heading", content: "Defining Machine Learning", level: 2 },
                        { id: "b6", type: "text", content: "Machine learning is a subset of artificial intelligence that enables systems to learn and improve from experience without being explicitly programmed. Instead of writing rules by hand, we feed data into algorithms that automatically find patterns.\n\nThe field has exploded in recent years thanks to three key factors: massive datasets, powerful hardware (especially GPUs), and breakthroughs in algorithm design." },
                        {
                            id: "b7", type: "labeled-graphic", title: "The AI Landscape", items: [
                                { label: "Artificial Intelligence", desc: "The broadest category — machines that simulate human intelligence" },
                                { label: "Machine Learning", desc: "Systems that learn patterns from data automatically" },
                                { label: "Deep Learning", desc: "Neural networks with many layers for complex pattern recognition" },
                                { label: "Generative AI", desc: "Models that create new content (text, images, code)" },
                            ]
                        },
                        {
                            id: "b8", type: "flashcards", items: [
                                { front: "What is Supervised Learning?", back: "Learning from labeled data where the correct output is known." },
                                { front: "What is Unsupervised Learning?", back: "Finding hidden patterns in data without pre-existing labels." },
                                { front: "What is a Feature?", back: "An individual measurable property of the data used as input." },
                                { front: "What is Overfitting?", back: "When a model learns noise and performs poorly on new data." },
                            ]
                        },
                        { id: "b9", type: "continue" },
                        { id: "b10", type: "knowledge-check", question: "Which type of learning uses labeled training data?", options: ["Unsupervised Learning", "Supervised Learning", "Reinforcement Learning", "Transfer Learning"], correct: 1, feedback: { correct: "That's right! Supervised learning uses labeled data.", incorrect: "Think about which approach requires knowing the correct answer for each training example." } },
                    ]
                },
                {
                    id: "l3", title: "Intro Quiz", type: "quiz", duration: 5, blocks: [
                        { id: "b11", type: "quiz-intro", title: "Section 1 Quiz", description: "Test your understanding of ML fundamentals.", questions: 3, passing: 80 },
                        { id: "b12", type: "quiz-question", question: "Machine learning is a subset of which field?", options: ["Data Science", "Artificial Intelligence", "Statistics", "Computer Engineering"], correct: 1, explanation: "ML falls under the broader umbrella of Artificial Intelligence." },
                        { id: "b13", type: "quiz-question", question: "What causes overfitting?", options: ["Too little training data", "Model is too simple", "Model memorizes noise in training data", "Learning rate is too low"], correct: 2, explanation: "Overfitting occurs when a model learns noise rather than the underlying pattern." },
                    ]
                },
            ]
        },
        {
            id: "s2", title: "Core Algorithms", icon: "🧠", lessons: [
                {
                    id: "l4", title: "Supervised Learning", type: "lesson", duration: 10, blocks: [
                        { id: "b15", type: "heading", content: "Supervised Learning Algorithms", level: 2 },
                        { id: "b16", type: "text", content: "Supervised learning is the most common type of ML. The model learns from input-output pairs to predict outputs for new, unseen inputs." },
                        {
                            id: "b17", type: "tabs", items: [
                                { label: "Linear Regression", icon: "📈", content: "Predicts a continuous value by fitting a line through data points. Best for simple relationships." },
                                { label: "Decision Trees", icon: "🌳", content: "Creates a tree-like model of decisions. Best for interpretable models." },
                                { label: "Neural Networks", icon: "🧠", content: "Layers of interconnected nodes. Best for image recognition and NLP." },
                                { label: "SVM", icon: "🎯", content: "Finds the optimal boundary separating classes. Best for smaller datasets." },
                            ]
                        },
                        { id: "b18", type: "callout", style: "tip", content: "Start simple. Linear regression and decision trees are often good enough for business problems." },
                    ]
                },
                {
                    id: "l5", title: "Unsupervised Learning", type: "lesson", duration: 8, blocks: [
                        { id: "b19", type: "heading", content: "Unsupervised Learning Algorithms", level: 2 },
                        { id: "b20", type: "text", content: "Unsupervised learning works with unlabeled data. The algorithm discovers structure on its own — finding groupings, reducing complexity, or detecting anomalies." },
                        {
                            id: "b21", type: "accordion", items: [
                                { title: "K-Means Clustering", content: "Groups data into K clusters. Use for customer segmentation or document grouping." },
                                { title: "Principal Component Analysis", content: "Reduces dimensionality while preserving variance. Use when you have too many features." },
                                { title: "Anomaly Detection", content: "Identifies rare observations. Use for fraud detection or quality control." },
                            ]
                        },
                    ]
                },
            ]
        },
        {
            id: "s3", title: "Evaluation & Deployment", icon: "📊", lessons: [
                {
                    id: "l6", title: "Evaluating Models", type: "lesson", duration: 10, blocks: [
                        { id: "b22", type: "heading", content: "Model Evaluation Metrics", level: 2 },
                        { id: "b23", type: "text", content: "Evaluating performance is critical. Always evaluate on data the model hasn't seen during training." },
                        {
                            id: "b24", type: "process", title: "Evaluation Workflow", steps: [
                                { title: "Split Data", desc: "80% training, 20% testing" },
                                { title: "Train Model", desc: "Fit on the training set only" },
                                { title: "Generate Predictions", desc: "Run test set through the trained model" },
                                { title: "Calculate Metrics", desc: "Measure accuracy, precision, recall, F1" },
                                { title: "Cross-Validate", desc: "Repeat with different splits for robustness" },
                            ]
                        },
                        {
                            id: "b25", type: "numbered-list", title: "Key Classification Metrics", items: [
                                { title: "Accuracy", desc: "Overall correctness — misleading with imbalanced data" },
                                { title: "Precision", desc: "Of positive predictions, how many were correct?" },
                                { title: "Recall", desc: "Of actual positives, how many did we catch?" },
                                { title: "F1-Score", desc: "Harmonic mean of precision and recall" },
                            ]
                        },
                    ]
                },
                {
                    id: "l7", title: "Final Assessment", type: "quiz", duration: 10, blocks: [
                        { id: "b26", type: "quiz-intro", title: "Final Assessment", description: "Demonstrate your mastery of ML fundamentals.", questions: 2, passing: 80 },
                        { id: "b27", type: "quiz-question", question: "What is the bias-variance tradeoff?", options: ["Speed vs accuracy", "Simplicity vs complex patterns", "Cost vs performance", "Supervised vs unsupervised"], correct: 1, explanation: "Finding the sweet spot between underfitting (high bias) and overfitting (high variance)." },
                        { id: "b28", type: "quiz-question", question: "Why should you never evaluate on training data?", options: ["It's too slow", "Results will be misleadingly optimistic", "Training data is corrupted", "It's just convention"], correct: 1, explanation: "The model already saw those examples — it doesn't reflect real-world performance." },
                    ]
                },
            ]
        },
    ]
};

const BLOCK_TYPES = [
    { type: "heading", icon: "𝐇", label: "Heading", cat: "Text" },
    { type: "text", icon: "¶", label: "Text Block", cat: "Text" },
    { type: "callout", icon: "💡", label: "Callout", cat: "Text" },
    { type: "numbered-list", icon: "①", label: "Numbered List", cat: "Text" },
    { type: "tabs", icon: "⊞", label: "Tabs", cat: "Interactive" },
    { type: "accordion", icon: "≡", label: "Accordion", cat: "Interactive" },
    { type: "flashcards", icon: "🃏", label: "Flashcards", cat: "Interactive" },
    { type: "process", icon: "→", label: "Process Steps", cat: "Interactive" },
    { type: "labeled-graphic", icon: "◎", label: "Labeled Graphic", cat: "Interactive" },
    { type: "continue", icon: "▶", label: "Continue", cat: "Interactive" },
    { type: "knowledge-check", icon: "✓", label: "Knowledge Check", cat: "Assessment" },
    { type: "hero", icon: "★", label: "Hero Banner", cat: "Media" },
    { type: "image", icon: "🖼", label: "Image", cat: "Media" },
    { type: "video", icon: "▶", label: "Video", cat: "Media" },
    { type: "embed", icon: "◧", label: "Embed / Code", cat: "Media" },
    { type: "divider", icon: "—", label: "Divider", cat: "Layout" },
    { type: "spacer", icon: "↕", label: "Spacer", cat: "Layout" },
];

// ── Block renderers ───────────────────────────────────────
function HeroBlock({ block, T, font }) {
    return (
        <div style={{ background: `linear-gradient(135deg,${T.primary}14,${T.primary}06)`, borderLeft: `4px solid ${T.primary}`, borderRadius: 12, padding: "36px 32px" }}>
            <h1 style={{ fontSize: 26, fontWeight: 800, color: T.text, lineHeight: 1.3, margin: 0, fontFamily: font }}>{block.content}</h1>
            {block.subtitle && <p style={{ fontSize: 15, color: T.muted, marginTop: 8, lineHeight: 1.6, fontFamily: font }}>{block.subtitle}</p>}
        </div>
    );
}
function TextBlock({ block, T, font, onChange }) {
    return <textarea value={block.content} onChange={e => onChange({ ...block, content: e.target.value })} style={{ width: "100%", padding: 12, border: `1.5px solid ${T.primary}20`, borderRadius: 8, fontSize: 14.5, lineHeight: 1.8, minHeight: 100, resize: "vertical", outline: "none", fontFamily: font, color: T.text, background: T.surface }} />;
}
function HeadingBlock({ block, T, font, onChange }) {
    const sz = block.level === 1 ? 24 : block.level === 3 ? 17 : 20;
    return <input value={block.content} onChange={e => onChange({ ...block, content: e.target.value })} style={{ fontSize: sz, fontWeight: 700, color: T.text, fontFamily: font, border: "none", outline: "none", background: "transparent", width: "100%", borderBottom: `2px solid ${T.primary}18`, paddingBottom: 8 }} />;
}
function ObjectivesBlock({ block, T, font }) {
    return (
        <div style={{ background: `${T.primary}08`, border: `1px solid ${T.primary}18`, borderRadius: 12, padding: "20px 24px" }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: T.primary, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: 14, fontFamily: font }}>{block.title || "Learning Objectives"}</div>
            {(block.items || []).map((item, i) => (
                <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 10 }}>
                    <div style={{ width: 24, height: 24, borderRadius: "50%", background: T.primary, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>{i + 1}</div>
                    <div style={{ fontSize: 14.5, color: T.text, lineHeight: 1.6, paddingTop: 2, fontFamily: font }}>{item}</div>
                </div>
            ))}
        </div>
    );
}
function CalloutBlock({ block, T, font }) {
    const map = { info: { bg: `${T.primary}08`, border: T.primary, icon: "ℹ️" }, tip: { bg: "#F0FDF4", border: "#10b981", icon: "💡" }, warning: { bg: "#FFFBEB", border: "#F59E0B", icon: "⚠️" }, danger: { bg: "#FEF2F2", border: "#EF4444", icon: "🚨" } };
    const s = map[block.style] || map.info;
    return (
        <div style={{ background: s.bg, borderLeft: `4px solid ${s.border}`, borderRadius: 8, padding: "16px 20px", display: "flex", gap: 12, alignItems: "flex-start" }}>
            <span style={{ fontSize: 18, flexShrink: 0 }}>{s.icon}</span>
            <div style={{ fontSize: 14, lineHeight: 1.7, color: T.text, fontFamily: font }}>{block.content}</div>
        </div>
    );
}
function TabsBlock({ block, T, font }) {
    const [active, setActive] = useState(0);
    return (
        <div style={{ border: `1px solid ${T.primary}18`, borderRadius: 12, overflow: "hidden" }}>
            <div style={{ display: "flex", background: `${T.primary}06`, borderBottom: `1px solid ${T.primary}15`, overflowX: "auto" }}>
                {(block.items || []).map((t, i) => (
                    <button key={i} onClick={() => setActive(i)} style={{ flex: 1, minWidth: 90, padding: "12px 14px", background: i === active ? T.surface : "transparent", border: "none", borderBottom: i === active ? `3px solid ${T.primary}` : "3px solid transparent", color: i === active ? T.primary : T.muted, fontSize: 13, fontWeight: i === active ? 700 : 500, cursor: "pointer", fontFamily: font, transition: "all .2s", whiteSpace: "nowrap" }}>
                        {t.icon && <span style={{ marginRight: 5 }}>{t.icon}</span>}{t.label}
                    </button>
                ))}
            </div>
            {block.items?.[active] && <div style={{ padding: "20px 24px", fontSize: 14.5, lineHeight: 1.8, color: T.text, fontFamily: font }}>{block.items[active].content}</div>}
        </div>
    );
}
function AccordionBlock({ block, T, font }) {
    const [open, setOpen] = useState({});
    return (
        <div style={{ border: `1px solid ${T.primary}15`, borderRadius: 12, overflow: "hidden" }}>
            {(block.items || []).map((item, i) => (
                <div key={i} style={{ borderBottom: i < block.items.length - 1 ? `1px solid ${T.primary}12` : "none" }}>
                    <button onClick={() => setOpen(p => ({ ...p, [i]: !p[i] }))} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px", background: open[i] ? `${T.primary}06` : "transparent", border: "none", cursor: "pointer", fontFamily: font, textAlign: "left" }}>
                        <span style={{ fontSize: 14.5, fontWeight: 600, color: T.text }}>{item.title}</span>
                        <span style={{ fontSize: 18, color: T.muted, display: "inline-block", transform: open[i] ? "rotate(180deg)" : "rotate(0)", transition: "transform .2s" }}>⌄</span>
                    </button>
                    {open[i] && <div style={{ padding: "4px 20px 18px", fontSize: 14, lineHeight: 1.8, color: T.muted, fontFamily: font }}>{item.content}</div>}
                </div>
            ))}
        </div>
    );
}
function FlashcardsBlock({ block, T, font }) {
    const [flipped, setFlipped] = useState({});
    return (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {(block.items || []).map((c, i) => (
                <div key={i} onClick={() => setFlipped(p => ({ ...p, [i]: !p[i] }))} style={{ background: flipped[i] ? `${T.primary}08` : T.surface, border: `2px solid ${flipped[i] ? T.primary : T.primary + "20"}`, borderRadius: 12, padding: "20px 18px", cursor: "pointer", minHeight: 100, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", transition: "all .25s" }}>
                    <div style={{ fontSize: 10, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8, fontWeight: 600 }}>{flipped[i] ? "✓ Answer" : "Tap to reveal"}</div>
                    <div style={{ fontSize: 14, fontWeight: flipped[i] ? 400 : 600, color: flipped[i] ? T.text : T.accent, lineHeight: 1.6, fontFamily: font }}>{flipped[i] ? c.back : c.front}</div>
                </div>
            ))}
        </div>
    );
}
function ProcessBlock({ block, T, font }) {
    const steps = block.steps || [];
    return (
        <div>
            {block.title && <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 16, fontFamily: font }}>{block.title}</div>}
            {steps.map((st, i) => {
                const step = typeof st === "string" ? { title: st } : st;
                return (
                    <div key={i} style={{ display: "flex", gap: 16, position: "relative", paddingBottom: i < steps.length - 1 ? 20 : 0 }}>
                        {i < steps.length - 1 && <div style={{ position: "absolute", left: 17, top: 38, bottom: 0, width: 2, background: `${T.primary}20` }} />}
                        <div style={{ width: 36, height: 36, borderRadius: "50%", background: T.primary, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 800, flexShrink: 0, boxShadow: `0 2px 8px ${T.primary}30` }}>{i + 1}</div>
                        <div style={{ paddingTop: 2, flex: 1 }}>
                            <div style={{ fontSize: 14.5, fontWeight: 600, color: T.text, fontFamily: font }}>{step.title}</div>
                            {step.desc && <div style={{ fontSize: 13, color: T.muted, marginTop: 3, lineHeight: 1.6, fontFamily: font }}>{step.desc}</div>}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
function LabeledGraphicBlock({ block, T, font }) {
    const [active, setActive] = useState(null);
    return (
        <div>
            {block.title && <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 14, fontFamily: font }}>{block.title}</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {(block.items || []).map((item, i) => (
                    <div key={i} onClick={() => setActive(active === i ? null : i)} style={{ background: active === i ? `${T.primary}10` : T.surface, border: `1.5px solid ${active === i ? T.primary : T.primary + "18"}`, borderRadius: 10, padding: "14px 18px", cursor: "pointer", transition: "all .2s" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <div style={{ width: 10, height: 10, borderRadius: "50%", background: T.primary, opacity: active === i ? 1 : 0.4 }} />
                                <span style={{ fontSize: 14.5, fontWeight: 600, color: active === i ? T.primary : T.text, fontFamily: font }}>{item.label}</span>
                            </div>
                            <span style={{ fontSize: 16, color: T.muted, display: "inline-block", transform: active === i ? "rotate(180deg)" : "", transition: "transform .2s" }}>⌄</span>
                        </div>
                        {active === i && <div style={{ marginTop: 10, marginLeft: 22, fontSize: 13.5, lineHeight: 1.7, color: T.muted, fontFamily: font }}>{item.desc}</div>}
                    </div>
                ))}
            </div>
        </div>
    );
}
function NumberedListBlock({ block, T, font }) {
    return (
        <div>
            {block.title && <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 14, fontFamily: font }}>{block.title}</div>}
            {(block.items || []).map((item, i) => (
                <div key={i} style={{ display: "flex", gap: 16, alignItems: "flex-start", marginBottom: 10, padding: "12px 16px", background: `${T.primary}05`, borderRadius: 10, border: `1px solid ${T.primary}10` }}>
                    <div style={{ width: 30, height: 30, borderRadius: 8, background: T.primary, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, flexShrink: 0 }}>{i + 1}</div>
                    <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 600, color: T.text, fontFamily: font }}>{item.title}</div>
                        {item.desc && <div style={{ fontSize: 13, color: T.muted, marginTop: 2, lineHeight: 1.6, fontFamily: font }}>{item.desc}</div>}
                    </div>
                </div>
            ))}
        </div>
    );
}
function ContinueBlock({ T }) {
    const [unlocked, setUnlocked] = useState(false);
    return (
        <div style={{ textAlign: "center", padding: "20px 0" }}>
            {!unlocked
                ? <button onClick={() => setUnlocked(true)} style={{ padding: "10px 28px", borderRadius: 8, border: "none", background: T.primary, color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", boxShadow: `0 2px 12px ${T.primary}30` }}>Continue ↓</button>
                : <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", color: T.muted, fontSize: 13 }}>
                    <div style={{ height: 1, flex: 1, maxWidth: 120, background: `${T.primary}20` }} />
                    <span>✓ Content unlocked</span>
                    <div style={{ height: 1, flex: 1, maxWidth: 120, background: `${T.primary}20` }} />
                </div>
            }
        </div>
    );
}
function KnowledgeCheckBlock({ block, T, font }) {
    const [selected, setSelected] = useState(null);
    const [submitted, setSubmitted] = useState(false);
    const ok = selected === block.correct;
    return (
        <div style={{ border: `2px solid ${T.primary}20`, borderRadius: 14, overflow: "hidden" }}>
            <div style={{ background: `${T.primary}08`, padding: "14px 20px", borderBottom: `1px solid ${T.primary}15` }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: T.primary, textTransform: "uppercase", letterSpacing: 1.2 }}>Knowledge Check</div>
            </div>
            <div style={{ padding: "20px 24px" }}>
                <p style={{ fontSize: 15, fontWeight: 600, color: T.text, marginBottom: 14, fontFamily: font }}>{block.question}</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {(block.options || []).map((o, i) => {
                        let bg = T.surface, border = `${T.primary}18`, color = T.text;
                        if (!submitted && selected === i) { bg = `${T.primary}10`; border = T.primary; color = T.primary; }
                        if (submitted && i === block.correct) { bg = "#ECFDF5"; border = "#10b981"; color = "#065f46"; }
                        if (submitted && selected === i && i !== block.correct) { bg = "#FEF2F2"; border = "#ef4444"; color = "#991b1b"; }
                        return (
                            <div key={i} onClick={() => !submitted && setSelected(i)} style={{ padding: "11px 16px", borderRadius: 10, border: `2px solid ${border}`, background: bg, color, cursor: submitted ? "default" : "pointer", fontSize: 14, fontFamily: font, display: "flex", alignItems: "center", gap: 12, transition: "all .15s" }}>
                                <div style={{ width: 22, height: 22, borderRadius: "50%", border: `2px solid ${border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0, background: (submitted && i === block.correct) ? "#10b981" : (!submitted && selected === i) ? T.primary : "transparent", color: (submitted && i === block.correct) || (!submitted && selected === i) ? "#fff" : "inherit" }}>
                                    {submitted && i === block.correct ? "✓" : String.fromCharCode(65 + i)}
                                </div>
                                {o}
                            </div>
                        );
                    })}
                </div>
                {selected !== null && !submitted && <button onClick={() => setSubmitted(true)} style={{ marginTop: 14, padding: "10px 24px", borderRadius: 8, border: "none", background: T.primary, color: "#fff", fontSize: 13.5, fontWeight: 600, cursor: "pointer" }}>Submit Answer</button>}
                {submitted && <div style={{ marginTop: 14, padding: "12px 16px", borderRadius: 10, background: ok ? "#ECFDF5" : "#FEF2F2", border: `1px solid ${ok ? "#BBF7D0" : "#FECACA"}`, fontSize: 13.5, color: ok ? "#065f46" : "#991b1b", lineHeight: 1.6, fontFamily: font }}><strong>{ok ? "Correct! " : "Not quite. "}</strong>{ok ? block.feedback?.correct : block.feedback?.incorrect}</div>}
            </div>
        </div>
    );
}
function QuizIntroBlock({ block, T, font }) {
    return (
        <div style={{ background: `linear-gradient(135deg,${T.primary}15,${T.primary}06)`, borderRadius: 14, padding: "32px 28px", textAlign: "center" }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>📝</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: T.text, fontFamily: font, marginBottom: 6 }}>{block.title}</div>
            <div style={{ fontSize: 14, color: T.muted, fontFamily: font, marginBottom: 16 }}>{block.description}</div>
            <div style={{ display: "flex", gap: 24, justifyContent: "center" }}>
                <div><div style={{ fontSize: 22, fontWeight: 800, color: T.primary }}>{block.questions}</div><div style={{ fontSize: 11, color: T.muted, textTransform: "uppercase", letterSpacing: 1 }}>Questions</div></div>
                <div style={{ width: 1, background: `${T.primary}20` }} />
                <div><div style={{ fontSize: 22, fontWeight: 800, color: T.primary }}>{block.passing}%</div><div style={{ fontSize: 11, color: T.muted, textTransform: "uppercase", letterSpacing: 1 }}>To Pass</div></div>
            </div>
        </div>
    );
}
function QuizQuestionBlock({ block, T, font, index }) {
    const [sel, setSel] = useState(null);
    const [done, setDone] = useState(false);
    const ok = sel === block.correct;
    return (
        <div style={{ border: `1.5px solid ${T.primary}18`, borderRadius: 12, padding: "20px 24px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: T.primary, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Question {index}</div>
            <p style={{ fontSize: 15, fontWeight: 600, color: T.text, marginBottom: 14, fontFamily: font }}>{block.question}</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {(block.options || []).map((o, i) => {
                    let bg = T.surface, bc = `${T.primary}18`, co = T.text;
                    if (!done && sel === i) { bg = `${T.primary}10`; bc = T.primary; co = T.primary; }
                    if (done && i === block.correct) { bg = "#ECFDF5"; bc = "#10b981"; co = "#065f46"; }
                    if (done && sel === i && i !== block.correct) { bg = "#FEF2F2"; bc = "#ef4444"; co = "#991b1b"; }
                    return <div key={i} onClick={() => !done && setSel(i)} style={{ padding: "10px 14px", borderRadius: 8, border: `1.5px solid ${bc}`, background: bg, color: co, cursor: done ? "default" : "pointer", fontSize: 13.5, fontFamily: font, transition: "all .15s" }}>{String.fromCharCode(65 + i)}) {o}</div>;
                })}
            </div>
            {sel !== null && !done && <button onClick={() => setDone(true)} style={{ marginTop: 12, padding: "8px 20px", borderRadius: 7, border: "none", background: T.primary, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Check</button>}
            {done && block.explanation && <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 8, background: ok ? "#ECFDF5" : "#FEF2F2", fontSize: 13, color: ok ? "#065f46" : "#991b1b", lineHeight: 1.6, fontFamily: font }}>{ok ? "✓ " : "✗ "}{block.explanation}</div>}
        </div>
    );
}

// ── Inline notification banner (no position:fixed issues) ─
function Banner({ banner }) {
    if (!banner) return null;
    const bg = { success: "#ECFDF5", error: "#FEF2F2", info: "#EFF6FF", warning: "#FFFBEB" }[banner.type] || "#EFF6FF";
    const col = { success: "#065f46", error: "#991b1b", info: "#1e40af", warning: "#92400E" }[banner.type] || "#1e40af";
    const ic = { success: "✓", error: "✗", info: "ℹ", warning: "⚠" }[banner.type] || "ℹ";
    return (
        <div style={{ background: bg, border: `1.5px solid ${col}30`, borderRadius: 10, padding: "12px 18px", marginBottom: 14, display: "flex", alignItems: "center", gap: 10, animation: "fadeUp .25s ease" }}>
            <span style={{ fontWeight: 800, color: col, fontSize: 15 }}>{ic}</span>
            <span style={{ fontSize: 13.5, color: col, lineHeight: 1.5, flex: 1 }}>{banner.msg}</span>
        </div>
    );
}

// ── Publish dropdown ──────────────────────────────────────
function PublishDropdown({ T, onClose, onPublish }) {
    return (
        <div style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 999, background: T.surface, border: `1px solid ${T.primary}20`, borderRadius: 12, padding: 8, minWidth: 220, boxShadow: "0 8px 32px rgba(0,0,0,0.15)", animation: "fadeUp .15s ease" }}>
            {[
                { icon: "🌐", label: "Publish to Web", sub: "Live URL, shareable link" },
                { icon: "📦", label: "Export SCORM 1.2", sub: "LMS-ready package" },
                { icon: "📦", label: "Export SCORM 2004", sub: "Advanced tracking" },
                { icon: "📡", label: "Export xAPI", sub: "Tin Can protocol" },
                { icon: "📄", label: "Export HTML5 Zip", sub: "Self-contained bundle" },
                { icon: "🖨", label: "Export PDF", sub: "Printable summary" },
            ].map(opt => (
                <div key={opt.label} onClick={() => { onPublish(opt.label); onClose(); }} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 8, cursor: "pointer", transition: "background .15s" }} onMouseEnter={e => e.currentTarget.style.background = `${T.primary}08`} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                    <span style={{ fontSize: 18 }}>{opt.icon}</span>
                    <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{opt.label}</div>
                        <div style={{ fontSize: 11, color: T.muted }}>{opt.sub}</div>
                    </div>
                </div>
            ))}
        </div>
    );
}

// ── Templates modal ───────────────────────────────────────
function TemplatesModal({ T, font, onSelect, onClose }) {
    return (
        <div style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }} onClick={onClose}>
            <div style={{ background: T.surface, borderRadius: 20, padding: 32, maxWidth: 600, width: "100%", boxShadow: "0 24px 64px rgba(0,0,0,0.25)", animation: "fadeUp .25s ease" }} onClick={e => e.stopPropagation()}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                    <div>
                        <h2 style={{ fontSize: 22, fontWeight: 800, color: T.text, fontFamily: font, margin: 0 }}>Start from a Template</h2>
                        <p style={{ fontSize: 13, color: T.muted, marginTop: 4 }}>Pre-built structures you can customize</p>
                    </div>
                    <button onClick={onClose} style={{ background: `${T.primary}08`, border: "none", borderRadius: 8, width: 32, height: 32, cursor: "pointer", fontSize: 16, color: T.muted }}>✕</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    {TEMPLATES.map(t => (
                        <div key={t.id} onClick={() => onSelect(t)} style={{ padding: 18, borderRadius: 12, border: `1.5px solid ${T.primary}15`, cursor: "pointer", transition: "all .15s" }} onMouseEnter={e => { e.currentTarget.style.borderColor = T.primary; e.currentTarget.style.background = `${T.primary}06`; }} onMouseLeave={e => { e.currentTarget.style.borderColor = `${T.primary}15`; e.currentTarget.style.background = "transparent"; }}>
                            <div style={{ fontSize: 28, marginBottom: 8 }}>{t.icon}</div>
                            <div style={{ fontSize: 14, fontWeight: 700, color: T.text, fontFamily: font, marginBottom: 4 }}>{t.name}</div>
                            <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.5 }}>{t.desc}</div>
                            <div style={{ marginTop: 8, fontSize: 11, color: T.primary, fontWeight: 600 }}>{t.sections} sections included</div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// ════════════════════════════════════════════════════════
// MAIN APP
// ════════════════════════════════════════════════════════
export default function CourseStudio() {
    const [view, setView] = useState("dash");
    const [course, setCourse] = useState(null);
    const [theme, setTheme] = useState(THEMES[0]);
    const [fontCfg, setFontCfg] = useState(FONTS[0]);
    const [si, setSi] = useState(0);
    const [li, setLi] = useState(0);
    const [expanded, setExpanded] = useState({ 0: true });
    const [preview, setPreview] = useState(false);
    const [previewDevice, setPreviewDevice] = useState("desktop");
    const [showPicker, setShowPicker] = useState(false);
    const [loadingCourse, setLoadingCourse] = useState(false);
    const [form, setForm] = useState({ topic: "", audience: "", level: "Beginner", lessons: "8-12" });
    const [rightPanel, setRightPanel] = useState(null);
    // AI state
    const [aiLoading, setAiLoading] = useState(false);
    const [aiAction, setAiAction] = useState("");   // which action is running
    const [aiPrompt, setAiPrompt] = useState("");
    // banner (inline feedback, no position:fixed)
    const [banner, setBanner] = useState(null);
    const bannerTimer = useRef(null);
    // publish
    const [publishOpen, setPublishOpen] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const publishRef = useRef(null);
    // settings
    const [navMode, setNavMode] = useState("Free navigation");
    const [completionMode, setCompletionMode] = useState("Both conditions met");
    const [courseTitle, setCourseTitle] = useState("");
    const [logoUrl, setLogoUrl] = useState(null);
    const [showTemplates, setShowTemplates] = useState(false);
    const logoRef = useRef(null);

    const T = theme;
    const font = fontCfg.family;

    const showBanner = useCallback((msg, type = "success", dur = 4000) => {
        if (bannerTimer.current) clearTimeout(bannerTimer.current);
        setBanner({ msg, type });
        bannerTimer.current = setTimeout(() => setBanner(null), dur);
    }, []);

    useEffect(() => {
        if (!publishOpen) return;
        const h = e => { if (publishRef.current && !publishRef.current.contains(e.target)) setPublishOpen(false); };
        document.addEventListener("mousedown", h);
        return () => document.removeEventListener("mousedown", h);
    }, [publishOpen]);

    useEffect(() => { if (course) setCourseTitle(course.title); }, [course]);

    // ── Get lesson text content ───────────────────────────
    const getLessonText = useCallback((secIdx, lesIdx) => {
        const blocks = course?.sections?.[secIdx]?.lessons?.[lesIdx]?.blocks || [];
        return blocks.filter(b => ["text", "heading", "callout"].includes(b.type)).map(b => b.content || "").join("\n\n");
    }, [course]);

    // ── Block mutations ───────────────────────────────────
    const updateBlocks = useCallback(fn => {
        setCourse(prev => {
            const next = JSON.parse(JSON.stringify(prev));
            next.sections[si].lessons[li].blocks = fn(next.sections[si].lessons[li].blocks);
            return next;
        });
    }, [si, li]);

    const moveBlock = useCallback((idx, dir) => updateBlocks(bs => { const a = [...bs], j = idx + dir; if (j < 0 || j >= a.length) return a;[a[idx], a[j]] = [a[j], a[idx]]; return a; }), [updateBlocks]);
    const dupBlock = useCallback(idx => updateBlocks(bs => { const a = [...bs], c = { ...JSON.parse(JSON.stringify(a[idx])), id: uid() }; a.splice(idx + 1, 0, c); return a; }), [updateBlocks]);
    const delBlock = useCallback(idx => updateBlocks(bs => bs.filter((_, i) => i !== idx)), [updateBlocks]);
    const patchBlock = useCallback((idx, b) => updateBlocks(bs => { const a = [...bs]; a[idx] = b; return a; }), [updateBlocks]);

    const insertBlock = useCallback(type => {
        const factory = mkBlock[type];
        if (!factory) return;
        updateBlocks(bs => [...bs, type === "continue" ? factory() : factory()]);
        setShowPicker(false);
        showBanner(`${type.replace(/-/g, " ")} block added`, "success", 2500);
    }, [updateBlocks, showBanner]);

    // ── Generate course ───────────────────────────────────
    const go = async () => {
        setLoadingCourse(true);
        await wait(2000);
        setCourse(JSON.parse(JSON.stringify(MOCK_COURSE)));
        setSi(0); setLi(0); setExpanded({ 0: true });
        setView("editor"); setLoadingCourse(false);
    };
    const loadTemplate = tpl => {
        setLoadingCourse(true);
        wait(1400).then(() => {
            setCourse(JSON.parse(JSON.stringify(MOCK_COURSE)));
            setSi(0); setLi(0); setExpanded({ 0: true });
            setView("editor"); setLoadingCourse(false);
            showBanner(`"${tpl.name}" template loaded`, "success");
        });
    };

    // ── Publish ───────────────────────────────────────────
    const handlePublish = async fmt => {
        setPublishing(true);
        showBanner(`Preparing ${fmt}…`, "info", 2500);
        await wait(2000);
        setPublishing(false);
        if (fmt === "Publish to Web") showBanner("🌐 Course published! Live at course.studio/ml-fundamentals", "success", 6000);
        else showBanner(`📦 ${fmt} downloaded successfully`, "success");
    };

    // ════════════════════════════════════════════════════
    // REAL AI ACTIONS — call Anthropic API
    // ════════════════════════════════════════════════════
    const runAI = async (actionLabel, customText = "") => {
        if (aiLoading) return;
        setAiLoading(true);
        setAiAction(actionLabel);
        showBanner(`✨ AI is working on: ${actionLabel}…`, "info", 30000);

        const lessonText = getLessonText(si, li);
        const title = course?.sections?.[si]?.lessons?.[li]?.title || "";

        try {
            if (actionLabel === "✏️ Rewrite") {
                const improved = await askGroq(
                    "You are an expert instructional designer. Rewrite the provided lesson content to be clearer, more engaging, and better structured. Keep the same meaning but improve the prose significantly. Return ONLY the improved text, no preamble.",
                    `Lesson: "${title}"\n\nContent:\n${lessonText}`
                );
                updateBlocks(bs => bs.map(b => b.type === "text" ? { ...b, content: improved } : b));
                showBanner("✏️ Lesson rewritten with improved clarity and engagement", "success");

            } else if (actionLabel === "📝 Add Quiz") {
                const result = await askGroqJSON(
                    `You are an instructional designer. Generate 3 quiz questions based on the lesson content.
Return JSON array: [{"question":"...","options":["A","B","C","D"],"correct":0,"explanation":"..."}]
correct is the 0-based index of the right answer.`,
                    `Lesson: "${title}"\n\nContent:\n${lessonText}`
                );
                const newBlocks = [mkBlock["quiz-intro"](`${title} Quiz`, "Test your understanding.")];
                result.forEach(q => newBlocks.push(mkBlock["quiz-question"](q.question, q.options, q.correct, q.explanation)));
                updateBlocks(bs => [...bs, ...newBlocks]);
                showBanner(`📝 Added quiz with ${result.length} questions based on lesson content`, "success");

            } else if (actionLabel === "📋 Summarize") {
                const summary = await askGroq(
                    "Write a concise 2-3 sentence summary of this lesson content. Start with 'In this lesson, you'll learn...' Be specific and informative.",
                    `Lesson: "${title}"\n\nContent:\n${lessonText}`
                );
                updateBlocks(bs => [{ ...mkBlock.callout(summary), style: "info" }, ...bs]);
                showBanner("📋 Summary callout added at the top of the lesson", "success");

            } else if (actionLabel === "🎯 Add Objectives") {
                const objs = await askGroqJSON(
                    `Generate 4 specific, measurable learning objectives for this lesson.
Return JSON array of strings: ["objective 1", "objective 2", "objective 3", "objective 4"]
Each should start with an action verb (Identify, Explain, Apply, etc.).`,
                    `Lesson: "${title}"\n\nContent:\n${lessonText}`
                );
                updateBlocks(bs => [mkBlock.objectives(objs), ...bs]);
                showBanner("🎯 Learning objectives added to the top of the lesson", "success");

            } else if (actionLabel === "🃏 Flashcards") {
                const cards = await askGroqJSON(
                    `Create 6 flashcard pairs from the key concepts in this lesson.
Return JSON array: [{"front":"question or term","back":"answer or definition"}]`,
                    `Lesson: "${title}"\n\nContent:\n${lessonText}`
                );
                updateBlocks(bs => [...bs, mkBlock.flashcards(cards)]);
                showBanner("🃏 Flashcard deck with 6 cards added to the lesson", "success");

            } else if (actionLabel === "🔄 Expand") {
                const expanded2 = await askGroq(
                    "Expand this lesson content significantly. Add more depth, concrete examples, real-world applications, and explanations of key concepts. Aim to roughly double the content length while maintaining quality.",
                    `Lesson: "${title}"\n\nCurrent content:\n${lessonText}`
                );
                updateBlocks(bs => bs.map(b => b.type === "text" ? { ...b, content: expanded2 } : b));
                showBanner("🔄 Lesson content expanded with more depth and examples", "success");

            } else if (actionLabel === "⚡ Custom") {
                if (!customText.trim()) { showBanner("Please enter a prompt first", "warning"); setAiLoading(false); setAiAction(""); return; }
                const result = await askGroq(
                    `You are an AI assistant for an e-learning authoring tool. The user has given you an instruction about modifying or generating content for this lesson.
Apply their instruction and return the improved/new content as plain text (not JSON). Be specific and helpful.`,
                    `Lesson: "${title}"\n\nCurrent content:\n${lessonText}\n\nUser instruction: ${customText}`
                );
                updateBlocks(bs => {
                    const hasText = bs.some(b => b.type === "text");
                    if (hasText) return bs.map(b => b.type === "text" ? { ...b, content: result } : b);
                    return [...bs, mkBlock.text(result)];
                });
                setAiPrompt("");
                showBanner("⚡ Custom AI instruction applied to lesson", "success");
            }
        } catch (err) {
            showBanner(`AI error: ${err.message || "Something went wrong. Please try again."}`, "error", 6000);
        }

        setAiLoading(false);
        setAiAction("");
    };

    // ── Computed ─────────────────────────────────────────
    const lesson = course?.sections?.[si]?.lessons?.[li];
    const totalLessons = course?.sections?.reduce((a, s) => a + s.lessons.length, 0) || 0;
    const totalDur = course?.sections?.reduce((a, s) => a + s.lessons.reduce((b, l) => b + (l.duration || 0), 0), 0) || 0;
    const nav = (s, l) => { setSi(s); setLi(l); setPreview(false); setBanner(null); };

    let qIdx = 0;
    const renderBlock = (block, idx) => {
        const p = { block, T, font };
        switch (block.type) {
            case "hero": return <HeroBlock {...p} />;
            case "text": return <TextBlock {...p} onChange={b => patchBlock(idx, b)} />;
            case "heading": return <HeadingBlock {...p} onChange={b => patchBlock(idx, b)} />;
            case "objectives": return <ObjectivesBlock {...p} />;
            case "callout": return <CalloutBlock {...p} />;
            case "tabs": return <TabsBlock {...p} />;
            case "accordion": return <AccordionBlock {...p} />;
            case "flashcards": return <FlashcardsBlock {...p} />;
            case "process": return <ProcessBlock {...p} />;
            case "labeled-graphic": return <LabeledGraphicBlock {...p} />;
            case "numbered-list": return <NumberedListBlock {...p} />;
            case "continue": return <ContinueBlock T={T} />;
            case "knowledge-check": return <KnowledgeCheckBlock {...p} />;
            case "quiz-intro": return <QuizIntroBlock {...p} />;
            case "quiz-question": { qIdx++; return <QuizQuestionBlock {...p} index={qIdx} />; }
            case "divider": return <hr style={{ border: "none", borderTop: `1px solid ${T.primary}15`, margin: "8px 0" }} />;
            case "spacer": return <div style={{ height: 32 }} />;
            case "image": return <div onClick={() => showBanner("Image upload: click to select a file", "info")} style={{ background: `${T.primary}05`, border: `2px dashed ${T.primary}25`, borderRadius: 12, padding: 40, textAlign: "center", cursor: "pointer" }}><span style={{ fontSize: 32 }}>🖼️</span><div style={{ fontSize: 13, color: T.muted, marginTop: 6 }}>Click to upload image</div></div>;
            case "video": return <div onClick={() => showBanner("Video block: paste a URL or upload a file", "info")} style={{ background: "#0f172a", borderRadius: 12, padding: 40, textAlign: "center", cursor: "pointer" }}><span style={{ fontSize: 32 }}>▶️</span><div style={{ fontSize: 13, color: "#94a3b8", marginTop: 6 }}>Add video URL or upload</div></div>;
            case "embed": return <div onClick={() => showBanner("Embed block: paste your HTML/iframe code", "info")} style={{ background: "#1e293b", borderRadius: 12, padding: 24, textAlign: "center", cursor: "pointer" }}><span style={{ fontSize: 13, color: "#94a3b8", fontFamily: "monospace" }}>{"<embed>"} Paste HTML, CSS, or JS code</span></div>;
            default: return null;
        }
    };

    const css = `
    @keyframes pulse{0%,100%{opacity:.4;transform:scale(.85)}50%{opacity:1;transform:scale(1.15)}}
    @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    @keyframes spin{to{transform:rotate(360deg)}}
    *{box-sizing:border-box;margin:0;padding:0}
    button{font-family:inherit;cursor:pointer}
    ::selection{background:${T.primary}20;color:${T.primary}}
    ::-webkit-scrollbar{width:5px}::-webkit-scrollbar-thumb{background:${T.primary}25;border-radius:3px}
  `;

    // ════════════════════════════════════════════════════
    // DASHBOARD
    // ════════════════════════════════════════════════════
    if (view === "dash") return (
        <div style={{ fontFamily: font, background: "#F8FAFC", color: "#0f172a", minHeight: "100vh" }}>
            <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700;9..40,800&family=Source+Serif+4:wght@400;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
            <style>{css}</style>
            {showTemplates && <TemplatesModal T={T} font={font} onSelect={t => { setShowTemplates(false); loadTemplate(t); }} onClose={() => setShowTemplates(false)} />}

            <div style={{ background: "#fff", borderBottom: "1px solid #E2E8F0", padding: "0 32px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 8, background: `linear-gradient(135deg,${T.primary},${T.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 16, fontWeight: 800 }}>C</div>
                    <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: -0.5 }}>Course Studio</span>
                    <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 6, background: `${T.primary}12`, color: T.primary, fontWeight: 600 }}>BETA</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                    <span style={{ fontSize: 13, color: "#64748b" }}>AI-powered authoring</span>
                    <div style={{ width: 32, height: 32, borderRadius: "50%", background: `${T.primary}15`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, cursor: "pointer" }}>👤</div>
                </div>
            </div>

            <div style={{ maxWidth: 600, margin: "0 auto", padding: "48px 24px" }}>
                <div style={{ textAlign: "center", marginBottom: 40, animation: "fadeUp .5s ease" }}>
                    <h1 style={{ fontSize: 32, fontWeight: 800, letterSpacing: -1, marginBottom: 8 }}>Create a Course</h1>
                    <p style={{ color: "#64748b", fontSize: 15, lineHeight: 1.6 }}>AI generates sections, lessons, and interactive blocks. Export to SCORM, xAPI, or web.</p>
                </div>
                <div style={{ background: "#fff", border: "1px solid #E2E8F0", borderRadius: 16, padding: 32, boxShadow: "0 4px 24px rgba(0,0,0,0.04)", animation: "fadeUp .6s ease" }}>
                    <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
                        <button style={{ flex: 1, padding: "10px 0", borderRadius: 8, border: `2px solid ${T.primary}`, background: `${T.primary}08`, color: T.primary, fontSize: 13, fontWeight: 700 }}>✨ Generate with AI</button>
                        <button onClick={() => setShowTemplates(true)} style={{ flex: 1, padding: "10px 0", borderRadius: 8, border: "2px solid #E2E8F0", background: "transparent", color: "#64748b", fontSize: 13, fontWeight: 600, transition: "all .2s" }} onMouseEnter={e => { e.currentTarget.style.borderColor = T.primary; e.currentTarget.style.color = T.primary; }} onMouseLeave={e => { e.currentTarget.style.borderColor = "#E2E8F0"; e.currentTarget.style.color = "#64748b"; }}>📄 Start from Template</button>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 6, display: "block", textTransform: "uppercase", letterSpacing: 0.8 }}>Course Topic *</label>
                            <input style={{ width: "100%", padding: "12px 16px", background: "#fff", border: "2px solid #E2E8F0", borderRadius: 10, fontSize: 15, outline: "none", fontFamily: "inherit", color: "#0f172a", transition: "border .2s" }} placeholder="e.g., Machine Learning for Product Managers" value={form.topic} onChange={e => setForm(p => ({ ...p, topic: e.target.value }))} onFocus={e => e.target.style.borderColor = T.primary} onBlur={e => e.target.style.borderColor = "#E2E8F0"} />
                        </div>
                        <div>
                            <label style={{ fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 6, display: "block", textTransform: "uppercase", letterSpacing: 0.8 }}>Target Audience *</label>
                            <input style={{ width: "100%", padding: "12px 16px", background: "#fff", border: "2px solid #E2E8F0", borderRadius: 10, fontSize: 15, outline: "none", fontFamily: "inherit", color: "#0f172a", transition: "border .2s" }} placeholder="e.g., Non-technical product managers" value={form.audience} onChange={e => setForm(p => ({ ...p, audience: e.target.value }))} onFocus={e => e.target.style.borderColor = T.primary} onBlur={e => e.target.style.borderColor = "#E2E8F0"} />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 6, display: "block", textTransform: "uppercase", letterSpacing: 0.8 }}>Difficulty</label>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 6 }}>
                                    {["Beginner", "Intermediate", "Advanced", "Expert"].map(l => (
                                        <div key={l} onClick={() => setForm(p => ({ ...p, level: l }))} style={{ padding: "8px 0", borderRadius: 8, border: `2px solid ${form.level === l ? T.primary : "#E2E8F0"}`, background: form.level === l ? `${T.primary}08` : "#fff", color: form.level === l ? T.primary : "#64748b", cursor: "pointer", textAlign: "center", fontWeight: 600, fontSize: 12, transition: "all .15s" }}>{l}</div>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label style={{ fontSize: 12, fontWeight: 700, color: "#334155", marginBottom: 6, display: "block", textTransform: "uppercase", letterSpacing: 0.8 }}>Estimated Lessons</label>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 6 }}>
                                    {["4-6", "8-12", "15-20", "25+"].map(n => (
                                        <div key={n} onClick={() => setForm(p => ({ ...p, lessons: n }))} style={{ padding: "8px 0", borderRadius: 8, border: `2px solid ${form.lessons === n ? T.primary : "#E2E8F0"}`, background: form.lessons === n ? `${T.primary}08` : "#fff", color: form.lessons === n ? T.primary : "#64748b", cursor: "pointer", textAlign: "center", fontWeight: 600, fontSize: 12, transition: "all .15s" }}>{n}</div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        {loadingCourse ? (
                            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "16px 0", justifyContent: "center" }}>
                                <div style={{ display: "flex", gap: 5 }}>{[0, 1, 2].map(i => <div key={i} style={{ width: 8, height: 8, borderRadius: "50%", background: T.primary, animation: `pulse 1.2s ease ${i * .15}s infinite` }} />)}</div>
                                <span style={{ color: "#64748b", fontSize: 14, fontWeight: 500 }}>Generating course structure…</span>
                            </div>
                        ) : (
                            <button onClick={go} disabled={!form.topic.trim() || !form.audience.trim()} style={{ padding: "14px 28px", borderRadius: 10, border: "none", background: `linear-gradient(135deg,${T.primary},${T.secondary})`, color: "#fff", fontSize: 15, fontWeight: 700, opacity: (!form.topic.trim() || !form.audience.trim()) ? 0.4 : 1, boxShadow: `0 4px 16px ${T.primary}30`, transition: "opacity .2s,transform .15s", alignSelf: "flex-end" }} onMouseEnter={e => { if (form.topic.trim() && form.audience.trim()) e.currentTarget.style.transform = "scale(1.02)"; }} onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}>
                                ✨ Generate Course
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );

    // ════════════════════════════════════════════════════
    // EDITOR
    // ════════════════════════════════════════════════════
    if (view === "editor" && course) {
        const deviceWidths = { desktop: 720, tablet: 600, mobile: 375 };
        const contentWidth = preview ? deviceWidths[previewDevice] : 720;
        qIdx = 0;

        const AI_BUTTONS = [
            { label: "✏️ Rewrite", desc: "Rewrite for clarity & engagement" },
            { label: "📝 Add Quiz", desc: "Generate quiz questions from content" },
            { label: "📋 Summarize", desc: "Add a summary callout at the top" },
            { label: "🎯 Add Objectives", desc: "Generate learning objectives" },
            { label: "🃏 Flashcards", desc: "Create flashcard deck from key terms" },
            { label: "🔄 Expand", desc: "Expand with more depth & examples" },
        ];

        return (
            <div style={{ fontFamily: font, background: T.bg, color: T.text, display: "flex", height: "100vh", overflow: "hidden" }}>
                <link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700;9..40,800&family=Source+Serif+4:wght@400;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
                <style>{css}</style>
                {showTemplates && <TemplatesModal T={T} font={font} onSelect={t => { setShowTemplates(false); loadTemplate(t); }} onClose={() => setShowTemplates(false)} />}
                <input ref={logoRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; if (f) { setLogoUrl(URL.createObjectURL(f)); showBanner("Logo uploaded", "success"); } }} />

                {/* ── LEFT SIDEBAR ── */}
                <div style={{ width: 252, minWidth: 252, background: T.surface, borderRight: `1px solid ${T.primary}12`, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                    <div style={{ padding: "14px 16px", borderBottom: `1px solid ${T.primary}10`, flexShrink: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                            <div style={{ width: 28, height: 28, borderRadius: 7, background: `linear-gradient(135deg,${T.primary},${T.secondary})`, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 13, fontWeight: 800, overflow: "hidden" }}>
                                {logoUrl ? <img src={logoUrl} alt="logo" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "C"}
                            </div>
                            <span style={{ fontSize: 13.5, fontWeight: 800, letterSpacing: -0.3, color: T.text }}>Course Studio</span>
                        </div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{course.title}</div>
                        <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{course.sections.length} sections · {totalLessons} lessons · {totalDur} min</div>
                    </div>
                    <div style={{ flex: 1, overflow: "auto", padding: "8px" }}>
                        {course.sections.map((sec, s2) => (
                            <div key={sec.id} style={{ marginBottom: 4 }}>
                                <div onClick={() => setExpanded(p => ({ ...p, [s2]: !p[s2] }))} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, cursor: "pointer", userSelect: "none", transition: "background .15s" }} onMouseEnter={e => e.currentTarget.style.background = `${T.primary}06`} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                                    <span style={{ fontSize: 14 }}>{sec.icon || "📁"}</span>
                                    <span style={{ fontSize: 12.5, fontWeight: 700, color: T.text, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sec.title}</span>
                                    <span style={{ fontSize: 9, color: T.muted, display: "inline-block", transform: expanded[s2] ? "rotate(90deg)" : "rotate(0)", transition: "transform .2s" }}>▶</span>
                                </div>
                                {expanded[s2] && sec.lessons.map((ls, l2) => {
                                    const act = si === s2 && li === l2;
                                    return (
                                        <div key={ls.id} onClick={() => nav(s2, l2)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 7, cursor: "pointer", marginBottom: 1, marginLeft: 12, background: act ? `${T.primary}12` : "transparent", transition: "all .15s" }} onMouseEnter={e => { if (!act) e.currentTarget.style.background = `${T.primary}06`; }} onMouseLeave={e => { if (!act) e.currentTarget.style.background = "transparent"; }}>
                                            <span style={{ fontSize: 12.5, opacity: act ? 1 : 0.6 }}>{ls.type === "quiz" ? "📝" : "📄"}</span>
                                            <span style={{ fontSize: 12, fontWeight: act ? 700 : 400, color: act ? T.primary : T.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{ls.title}</span>
                                            <span style={{ fontSize: 10, color: T.muted, opacity: 0.6 }}>{ls.duration}m</span>
                                        </div>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                    <div style={{ padding: "10px 12px", borderTop: `1px solid ${T.primary}10`, display: "flex", flexDirection: "column", gap: 4, flexShrink: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 8px" }}>
                            {[{ name: "You", av: "👤", color: T.primary }, { name: "Sarah K.", av: "👩", color: "#e11d48" }].map((c, i) => (
                                <div key={i} title={c.name} style={{ width: 24, height: 24, borderRadius: "50%", background: `${c.color}20`, border: `2px solid ${c.color}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, marginLeft: i > 0 ? -6 : 0, cursor: "pointer" }}>{c.av}</div>
                            ))}
                            <span style={{ fontSize: 11, color: T.muted, marginLeft: 4 }}>2 editing</span>
                        </div>
                        {[{ label: "🎨 Theme & Branding", panel: "theme" }, { label: "⚙️ Course Settings", panel: "settings" }].map(btn => (
                            <button key={btn.panel} onClick={() => setRightPanel(rightPanel === btn.panel ? null : btn.panel)} style={{ background: rightPanel === btn.panel ? `${T.primary}08` : "none", border: "none", color: rightPanel === btn.panel ? T.primary : T.muted, fontSize: 12, padding: "6px 8px", borderRadius: 6, textAlign: "left", fontWeight: rightPanel === btn.panel ? 600 : 400, transition: "all .15s" }}>{btn.label}</button>
                        ))}
                        <button onClick={() => { setView("dash"); setCourse(null); }} style={{ background: "none", border: "none", color: T.muted, fontSize: 12, padding: "6px 8px", borderRadius: 6, textAlign: "left" }}>← Back to Dashboard</button>
                    </div>
                </div>

                {/* ── CENTER ── */}
                <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
                    {/* Toolbar */}
                    <div style={{ padding: "8px 20px", borderBottom: `1px solid ${T.primary}10`, display: "flex", justifyContent: "space-between", alignItems: "center", background: T.surface, gap: 12, flexShrink: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flex: 1 }}>
                            <span style={{ fontSize: 12, color: T.muted, whiteSpace: "nowrap" }}>{course.sections[si]?.title}</span>
                            <span style={{ fontSize: 12, color: T.muted }}>›</span>
                            <span style={{ fontSize: 13, fontWeight: 700, color: T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lesson?.title}</span>
                            <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 5, background: lesson?.type === "quiz" ? "#FEF3C7" : `${T.primary}08`, color: lesson?.type === "quiz" ? "#92400E" : T.primary, fontWeight: 600, flexShrink: 0 }}>{lesson?.type === "quiz" ? "Quiz" : "Lesson"}</span>
                        </div>
                        <div style={{ display: "flex", gap: 4, alignItems: "center", flexShrink: 0 }}>
                            {[{ icon: "🖥", d: "desktop" }, { icon: "📱", d: "tablet" }, { icon: "📲", d: "mobile" }].map(({ icon, d }) => (
                                <button key={d} title={d} onClick={() => { setPreviewDevice(d); setPreview(true); }} style={{ background: preview && previewDevice === d ? `${T.primary}12` : "transparent", border: `1.5px solid ${preview && previewDevice === d ? T.primary : "transparent"}`, borderRadius: 6, padding: "5px 8px", fontSize: 13, color: preview && previewDevice === d ? T.primary : T.muted, transition: "all .15s" }}>{icon}</button>
                            ))}
                            {preview && <button onClick={() => setPreview(false)} style={{ background: "none", border: "none", color: T.primary, fontSize: 12, fontWeight: 600, padding: "5px 8px" }}>✏️ Edit</button>}
                            <div style={{ width: 1, height: 20, background: `${T.primary}15`, margin: "0 4px" }} />
                            <button onClick={() => setRightPanel(rightPanel === "ai" ? null : "ai")} style={{ padding: "6px 14px", borderRadius: 7, border: `1.5px solid ${T.primary}30`, background: rightPanel === "ai" ? `${T.primary}10` : "transparent", color: T.primary, fontSize: 12, fontWeight: 600, transition: "all .15s" }}>✨ AI Assist</button>
                            <div ref={publishRef} style={{ position: "relative" }}>
                                <button onClick={() => setPublishOpen(p => !p)} style={{ padding: "6px 16px", borderRadius: 7, border: "none", background: publishing ? "#94a3b8" : `linear-gradient(135deg,${T.primary},${T.secondary})`, color: "#fff", fontSize: 12, fontWeight: 700, boxShadow: `0 2px 8px ${T.primary}25`, display: "flex", alignItems: "center", gap: 6, transition: "all .2s" }}>
                                    {publishing && <span style={{ width: 12, height: 12, border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin .7s linear infinite", display: "inline-block" }} />}
                                    {publishing ? "Publishing…" : "Publish ▾"}
                                </button>
                                {publishOpen && <PublishDropdown T={T} onClose={() => setPublishOpen(false)} onPublish={handlePublish} />}
                            </div>
                        </div>
                    </div>

                    {/* Canvas */}
                    <div style={{ flex: 1, overflow: "auto", padding: "24px 32px" }}>
                        <div style={{ maxWidth: contentWidth, margin: "0 auto", transition: "max-width .3s ease" }}>
                            {/* Inline banner */}
                            <Banner banner={banner} />

                            {preview && previewDevice === "mobile" && (
                                <div style={{ background: T.surface, borderRadius: "20px 20px 0 0", border: `2px solid ${T.primary}15`, borderBottom: "none", padding: "10px 0", textAlign: "center" }}>
                                    <div style={{ width: 40, height: 4, borderRadius: 2, background: `${T.primary}20`, margin: "0 auto" }} />
                                </div>
                            )}
                            <div style={{ background: preview ? T.surface : "transparent", borderRadius: preview && previewDevice !== "mobile" ? 12 : 0, border: preview ? `1px solid ${T.primary}12` : "none", padding: preview ? "28px 32px" : 0, boxShadow: preview ? `0 4px 24px ${T.primary}08` : "none" }}>
                                {lesson?.blocks?.map((block, idx) => (
                                    <div key={block.id || idx} style={{ marginBottom: 18, animation: "fadeUp .3s ease", animationDelay: `${idx * .02}s`, animationFillMode: "both" }}>
                                        {!preview && (
                                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4, opacity: 0.7 }}>
                                                <span style={{ fontSize: 10, color: T.muted, textTransform: "uppercase", fontWeight: 700, letterSpacing: 1 }}>
                                                    {BLOCK_TYPES.find(b => b.type === block.type)?.icon || "·"} {block.type.replace(/-/g, " ")}
                                                </span>
                                                <div style={{ display: "flex", gap: 1 }}>
                                                    {[
                                                        { icon: "↑", tip: "Move up", fn: () => moveBlock(idx, -1), danger: false },
                                                        { icon: "↓", tip: "Move down", fn: () => moveBlock(idx, +1), danger: false },
                                                        { icon: "⧉", tip: "Duplicate", fn: () => { dupBlock(idx); showBanner("Block duplicated", "success", 2000); }, danger: false },
                                                        { icon: "×", tip: "Delete", fn: () => { delBlock(idx); showBanner("Block deleted", "warning", 2000); }, danger: true },
                                                    ].map(btn => (
                                                        <button key={btn.icon} title={btn.tip} onClick={btn.fn} style={{ background: "none", border: "none", color: btn.danger ? "#ef4444" : T.muted, fontSize: 13, padding: "2px 7px", borderRadius: 4, transition: "all .1s" }} onMouseEnter={e => { e.currentTarget.style.background = btn.danger ? "#fef2f2" : `${T.primary}10`; if (!btn.danger) e.currentTarget.style.color = T.primary; }} onMouseLeave={e => { e.currentTarget.style.background = "none"; e.currentTarget.style.color = btn.danger ? "#ef4444" : T.muted; }}>{btn.icon}</button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        <div style={{ background: !preview ? T.surface : "transparent", border: !preview ? `1px solid ${T.primary}10` : "none", borderRadius: 12, padding: !preview ? 20 : 0 }}>
                                            {renderBlock(block, idx)}
                                        </div>
                                    </div>
                                ))}

                                {/* Add block */}
                                {!preview && (
                                    <div style={{ marginTop: 8 }}>
                                        {!showPicker ? (
                                            <button onClick={() => setShowPicker(true)} style={{ width: "100%", padding: 16, border: `2px dashed ${T.primary}25`, borderRadius: 12, background: "transparent", color: T.muted, fontSize: 13, fontWeight: 600, transition: "all .2s" }} onMouseEnter={e => { e.currentTarget.style.borderColor = T.primary; e.currentTarget.style.color = T.primary; e.currentTarget.style.background = `${T.primary}04`; }} onMouseLeave={e => { e.currentTarget.style.borderColor = `${T.primary}25`; e.currentTarget.style.color = T.muted; e.currentTarget.style.background = "transparent"; }}>
                                                + Add Block
                                            </button>
                                        ) : (
                                            <div style={{ background: T.surface, border: `1px solid ${T.primary}15`, borderRadius: 14, padding: 20, boxShadow: `0 4px 20px ${T.primary}10` }}>
                                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                                    <span style={{ fontSize: 14, fontWeight: 700, color: T.text }}>Insert Block</span>
                                                    <button onClick={() => setShowPicker(false)} style={{ background: "none", border: "none", color: T.muted, fontSize: 16 }}>✕</button>
                                                </div>
                                                {["Text", "Interactive", "Assessment", "Media", "Layout"].map(cat => {
                                                    const items = BLOCK_TYPES.filter(b => b.cat === cat);
                                                    return (
                                                        <div key={cat} style={{ marginBottom: 12 }}>
                                                            <div style={{ fontSize: 10, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>{cat}</div>
                                                            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 6 }}>
                                                                {items.map(bt => (
                                                                    <button key={bt.type} onClick={() => insertBlock(bt.type)} style={{ padding: "10px 6px", borderRadius: 8, border: `1.5px solid ${T.primary}12`, background: T.surface, textAlign: "center", fontSize: 11.5, fontWeight: 500, color: T.text, transition: "all .15s" }} onMouseEnter={e => { e.currentTarget.style.borderColor = T.primary; e.currentTarget.style.background = `${T.primary}06`; e.currentTarget.style.color = T.primary; }} onMouseLeave={e => { e.currentTarget.style.borderColor = `${T.primary}12`; e.currentTarget.style.background = T.surface; e.currentTarget.style.color = T.text; }}>
                                                                        <span style={{ fontSize: 16, display: "block", marginBottom: 3 }}>{bt.icon}</span>{bt.label}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Prev / Next */}
                            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 24, paddingTop: 16, borderTop: `1px solid ${T.primary}10` }}>
                                <button onClick={() => {
                                    if (li > 0) setLi(li - 1);
                                    else if (si > 0) { setSi(si - 1); setLi(course.sections[si - 1].lessons.length - 1); setExpanded(p => ({ ...p, [si - 1]: true })); }
                                }} disabled={si === 0 && li === 0} style={{ background: "none", border: `1.5px solid ${T.primary}20`, borderRadius: 8, padding: "8px 16px", color: si === 0 && li === 0 ? `${T.muted}50` : T.text, fontSize: 13, fontWeight: 600, transition: "all .15s" }} onMouseEnter={e => { if (!(si === 0 && li === 0)) e.currentTarget.style.borderColor = T.primary; }} onMouseLeave={e => e.currentTarget.style.borderColor = `${T.primary}20`}>
                                    ← Previous
                                </button>
                                <button onClick={() => {
                                    const sec = course.sections[si];
                                    if (li < sec.lessons.length - 1) setLi(li + 1);
                                    else if (si < course.sections.length - 1) { setSi(si + 1); setLi(0); setExpanded(p => ({ ...p, [si + 1]: true })); }
                                    else showBanner("🎉 You've reached the end of the course!", "success");
                                }} style={{ background: T.primary, border: "none", borderRadius: 8, padding: "8px 20px", color: "#fff", fontSize: 13, fontWeight: 700, boxShadow: `0 2px 8px ${T.primary}25`, transition: "transform .15s" }} onMouseEnter={e => e.currentTarget.style.transform = "scale(1.02)"} onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}>
                                    Next Lesson →
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── RIGHT PANEL ── */}
                {rightPanel && (
                    <div style={{ width: 280, minWidth: 280, background: T.surface, borderLeft: `1px solid ${T.primary}12`, overflow: "auto", display: "flex", flexDirection: "column" }}>
                        <div style={{ padding: "16px 18px", borderBottom: `1px solid ${T.primary}10`, display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
                            <span style={{ fontSize: 14, fontWeight: 700, color: T.text }}>
                                {rightPanel === "theme" ? "🎨 Theme & Branding" : rightPanel === "settings" ? "⚙️ Course Settings" : "✨ AI Assistant"}
                            </span>
                            <button onClick={() => setRightPanel(null)} style={{ background: "none", border: "none", color: T.muted, fontSize: 16 }}>✕</button>
                        </div>
                        <div style={{ flex: 1, overflow: "auto", padding: "16px 18px" }}>

                            {/* THEME PANEL */}
                            {rightPanel === "theme" && <>
                                <div style={{ marginBottom: 20 }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Color Theme</div>
                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
                                        {THEMES.map(t => (
                                            <div key={t.id} onClick={() => { setTheme(t); showBanner(`${t.name} theme applied`, "success", 2000); }} style={{ padding: "10px 8px", borderRadius: 8, border: `2px solid ${theme.id === t.id ? t.primary : t.primary + "20"}`, cursor: "pointer", textAlign: "center", background: theme.id === t.id ? `${t.primary}08` : "transparent", transition: "all .15s" }}>
                                                <div style={{ width: 24, height: 24, borderRadius: "50%", background: `linear-gradient(135deg,${t.primary},${t.secondary})`, margin: "0 auto 4px" }} />
                                                <div style={{ fontSize: 10, fontWeight: 600, color: theme.id === t.id ? t.primary : T.muted }}>{t.name}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div style={{ marginBottom: 20 }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Typography</div>
                                    {FONTS.map(f => (
                                        <div key={f.id} onClick={() => { setFontCfg(f); showBanner(`${f.name} font applied`, "success", 2000); }} style={{ padding: "10px 12px", borderRadius: 8, border: `2px solid ${fontCfg.id === f.id ? T.primary : T.primary + "15"}`, cursor: "pointer", marginBottom: 6, background: fontCfg.id === f.id ? `${T.primary}06` : "transparent", transition: "all .15s" }}>
                                            <div style={{ fontSize: 13, fontWeight: 600, color: T.text, fontFamily: f.family }}>{f.name}</div>
                                            <div style={{ fontSize: 11, color: T.muted, fontFamily: f.family }}>The quick brown fox jumps</div>
                                        </div>
                                    ))}
                                </div>
                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Logo</div>
                                    <div onClick={() => logoRef.current?.click()} style={{ border: `2px dashed ${T.primary}25`, borderRadius: 10, padding: 20, textAlign: "center", cursor: "pointer", transition: "all .2s" }} onMouseEnter={e => { e.currentTarget.style.borderColor = T.primary; e.currentTarget.style.background = `${T.primary}04`; }} onMouseLeave={e => { e.currentTarget.style.borderColor = `${T.primary}25`; e.currentTarget.style.background = "transparent"; }}>
                                        {logoUrl ? <img src={logoUrl} alt="logo" style={{ maxHeight: 48, maxWidth: "100%", borderRadius: 6 }} /> : <><span style={{ fontSize: 24 }}>🏢</span><div style={{ fontSize: 11, color: T.muted, marginTop: 4 }}>Click to upload logo</div></>}
                                    </div>
                                    {logoUrl && <button onClick={() => { setLogoUrl(null); showBanner("Logo removed", "warning", 2000); }} style={{ marginTop: 8, width: "100%", padding: "6px 0", borderRadius: 7, border: "1px solid #fecaca", background: "#fef2f2", color: "#ef4444", fontSize: 12, fontWeight: 600 }}>Remove Logo</button>}
                                </div>
                            </>}

                            {/* SETTINGS PANEL */}
                            {rightPanel === "settings" && <>
                                <div style={{ marginBottom: 18 }}>
                                    <label style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6, display: "block" }}>Course Title</label>
                                    <div style={{ display: "flex", gap: 6 }}>
                                        <input style={{ flex: 1, padding: "9px 12px", border: `1.5px solid ${T.primary}20`, borderRadius: 8, fontSize: 13, outline: "none", color: T.text, background: T.surface, fontFamily: "inherit" }} value={courseTitle} onChange={e => setCourseTitle(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { setCourse(p => ({ ...p, title: courseTitle })); showBanner("Title saved", "success", 2000); } }} />
                                        <button onClick={() => { setCourse(p => ({ ...p, title: courseTitle })); showBanner("Title saved", "success", 2000); }} style={{ padding: "9px 14px", borderRadius: 8, border: "none", background: T.primary, color: "#fff", fontSize: 12, fontWeight: 700 }}>Save</button>
                                    </div>
                                </div>
                                <div style={{ marginBottom: 18 }}>
                                    <label style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6, display: "block" }}>Navigation Mode</label>
                                    {["Free navigation", "Sequential (locked)", "Sequential (unlocked)"].map(n => (
                                        <div key={n} onClick={() => { setNavMode(n); showBanner(`Navigation: "${n}"`, "success", 2000); }} style={{ padding: "9px 12px", borderRadius: 8, border: `1.5px solid ${navMode === n ? T.primary : T.primary + "15"}`, marginBottom: 5, fontSize: 12.5, color: navMode === n ? T.primary : T.muted, fontWeight: navMode === n ? 600 : 400, cursor: "pointer", background: navMode === n ? `${T.primary}06` : "transparent", transition: "all .15s", display: "flex", alignItems: "center", gap: 8 }}>
                                            <span style={{ fontSize: 10 }}>{navMode === n ? "●" : "○"}</span> {n}
                                        </div>
                                    ))}
                                </div>
                                <div style={{ marginBottom: 18 }}>
                                    <label style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8, display: "block" }}>Export Format</label>
                                    {["SCORM 1.2", "SCORM 2004", "xAPI (Tin Can)", "HTML5 Web Package", "PDF Summary"].map(f => (
                                        <div key={f} onClick={() => handlePublish(`Export ${f}`)} style={{ padding: "9px 12px", borderRadius: 8, border: `1px solid ${T.primary}12`, marginBottom: 5, fontSize: 12.5, color: T.text, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, transition: "all .15s" }} onMouseEnter={e => { e.currentTarget.style.background = `${T.primary}06`; e.currentTarget.style.borderColor = `${T.primary}30`; }} onMouseLeave={e => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.borderColor = `${T.primary}12`; }}>
                                            <span style={{ fontSize: 14 }}>📦</span> {f} <span style={{ marginLeft: "auto", fontSize: 10, color: T.primary, fontWeight: 600 }}>Export →</span>
                                        </div>
                                    ))}
                                </div>
                                <div>
                                    <label style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 6, display: "block" }}>Completion Criteria</label>
                                    {["All lessons viewed", "Quiz score ≥ 80%", "Both conditions met"].map(c => (
                                        <div key={c} onClick={() => { setCompletionMode(c); showBanner(`Completion: "${c}"`, "success", 2000); }} style={{ padding: "9px 10px", fontSize: 12.5, color: completionMode === c ? T.primary : T.muted, fontWeight: completionMode === c ? 600 : 400, cursor: "pointer", display: "flex", alignItems: "center", gap: 8, borderRadius: 7, background: completionMode === c ? `${T.primary}06` : "transparent", border: `1.5px solid ${completionMode === c ? T.primary : "transparent"}`, marginBottom: 4, transition: "all .15s" }}>
                                            <span style={{ fontSize: 10 }}>{completionMode === c ? "●" : "○"}</span> {c}
                                        </div>
                                    ))}
                                </div>
                            </>}

                            {/* AI PANEL */}
                            {rightPanel === "ai" && <>
                                <div style={{ marginBottom: 16, padding: "12px 14px", borderRadius: 10, background: `${T.primary}06`, border: `1px solid ${T.primary}15` }}>
                                    <div style={{ fontSize: 12.5, fontWeight: 600, color: T.text, marginBottom: 2 }}>AI-powered editing</div>
                                    <div style={{ fontSize: 11, color: T.muted }}>Actions below will read your lesson content and use AI to modify or expand it in real-time.</div>
                                </div>

                                {aiLoading && (
                                    <div style={{ marginBottom: 14, padding: "12px 14px", borderRadius: 10, background: `${T.primary}08`, border: `1.5px solid ${T.primary}30`, display: "flex", alignItems: "center", gap: 10 }}>
                                        <span style={{ width: 16, height: 16, border: `3px solid ${T.primary}30`, borderTopColor: T.primary, borderRadius: "50%", animation: "spin .7s linear infinite", display: "inline-block", flexShrink: 0 }} />
                                        <div>
                                            <div style={{ fontSize: 12.5, fontWeight: 600, color: T.primary }}>Working: {aiAction}</div>
                                            <div style={{ fontSize: 11, color: T.muted }}>Calling AI… this may take a few seconds</div>
                                        </div>
                                    </div>
                                )}

                                <div style={{ marginBottom: 16 }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>One-Click Actions</div>
                                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                                        {AI_BUTTONS.map(({ label, desc }) => (
                                            <button key={label} onClick={() => runAI(label)} disabled={aiLoading} style={{ padding: "12px 10px", borderRadius: 10, border: `1.5px solid ${aiAction === label ? T.primary : T.primary + "18"}`, background: aiAction === label ? `${T.primary}08` : T.surface, cursor: aiLoading ? "not-allowed" : "pointer", textAlign: "center", transition: "all .15s", opacity: aiLoading && aiAction !== label ? 0.5 : 1 }} onMouseEnter={e => { if (!aiLoading) { e.currentTarget.style.borderColor = T.primary; e.currentTarget.style.background = `${T.primary}06`; } }} onMouseLeave={e => { if (aiAction !== label) { e.currentTarget.style.borderColor = `${T.primary}18`; e.currentTarget.style.background = T.surface; } }}>
                                                <div style={{ fontSize: 20, marginBottom: 4 }}>{label.split(" ")[0]}</div>
                                                <div style={{ fontSize: 12, fontWeight: 700, color: T.text, marginBottom: 2 }}>{label.slice(label.indexOf(" ") + 1)}</div>
                                                <div style={{ fontSize: 10, color: T.muted, lineHeight: 1.4 }}>{desc}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Custom Prompt</div>
                                    <textarea value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} placeholder="e.g. 'Add a real-world example about Netflix' or 'Make this more casual in tone'…" style={{ width: "100%", padding: 12, border: `1.5px solid ${T.primary}20`, borderRadius: 10, fontSize: 12.5, minHeight: 90, resize: "vertical", outline: "none", fontFamily: "inherit", color: T.text, background: T.surface, lineHeight: 1.6 }} />
                                    <button onClick={() => runAI("⚡ Custom", aiPrompt)} disabled={!aiPrompt.trim() || aiLoading} style={{ marginTop: 8, width: "100%", padding: "11px 0", borderRadius: 9, border: "none", background: (!aiPrompt.trim() || aiLoading) ? "#94a3b8" : `linear-gradient(135deg,${T.primary},${T.secondary})`, color: "#fff", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, transition: "all .2s" }}>
                                        {aiLoading && aiAction === "⚡ Custom"
                                            ? <><span style={{ width: 14, height: 14, border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin .7s linear infinite", display: "inline-block" }} /> Running…</>
                                            : "⚡ Run Custom Prompt"
                                        }
                                    </button>
                                </div>
                            </>}

                        </div>
                    </div>
                )}
            </div>
        );
    }

    return null;
}
