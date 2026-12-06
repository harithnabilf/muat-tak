// The app's first sample plan, kept for tests: our drawing of a 3.0 × 3.4 m bedroom with a bed, desk, chair and
// wardrobe (validation/plan-inputs/bedroom-mm.png, made by tools/make-test-plans.py) and what the AI reader
// answered for it, exactly as Gemini gemini-flash-lite-latest returned it on 5 Dec 2026. The app's sample plan
// is now the wheelchair room (samplePlan.ts); this one stays because it has a chair at its desk.
export const BEDROOM_PLAN = {
  image: { w: 860, h: 940 },
  raw: {
  "planKind": "single room",
  "rooms": [
    {
      "name": "BEDROOM",
      "shape": "rectangle",
      "left": 124,
      "top": 114,
      "right": 877,
      "bottom": 887,
      "corners": [
        {
          "x": 124,
          "y": 114
        },
        {
          "x": 877,
          "y": 114
        },
        {
          "x": 877,
          "y": 887
        },
        {
          "x": 124,
          "y": 887
        }
      ],
      "across": {
        "text": "3000",
        "unit": "mm",
        "from": "dimension line"
      },
      "down": {
        "text": "3400",
        "unit": "mm",
        "from": "dimension line"
      },
      "doors": [
        {
          "left": 639,
          "top": 698,
          "right": 818,
          "bottom": 887,
          "type": "swing",
          "hinge": "right",
          "opensInto": "this room",
          "isEntrance": true
        }
      ],
      "windows": [
        {
          "left": 406,
          "top": 114,
          "right": 687,
          "bottom": 139
        }
      ],
      "furniture": [
        {
          "kind": "bed",
          "label": "bed",
          "left": 150,
          "top": 153,
          "right": 361,
          "bottom": 542
        },
        {
          "kind": "desk",
          "label": "DESK",
          "left": 408,
          "top": 164,
          "right": 685,
          "bottom": 245
        },
        {
          "kind": "chair",
          "label": "chair",
          "left": 499,
          "top": 270,
          "right": 594,
          "bottom": 356
        },
        {
          "kind": "wardrobe",
          "label": "wardrobe",
          "left": 720,
          "top": 309,
          "right": 849,
          "bottom": 501
        }
      ]
    }
  ],
  "notes": [
    "All dimensions in mm."
  ]
} as unknown,
};
