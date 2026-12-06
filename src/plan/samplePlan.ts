// The sample plan: our own drawing of the wheelchair user's room, 3.8 × 4.0 m (public/plans/wheelchair-room.png,
// made by tools/make-test-plans.py --sample; the same room as the Wheelchair user's room example), and what the
// AI reader answered for it, saved so the sample works with no network. The answer is kept exactly as Gemini
// gemini-flash-lite-latest returned it on 6 Dec 2026; it goes through the same checks and geometry as a live reading.
export const SAMPLE_PLAN = {
  image: 'plans/wheelchair-room.png',
  readBy: 'Gemini gemini-flash-lite-latest, saved 6 Dec 2026',
  raw: {
  "planKind": "single room",
  "rooms": [
    {
      "name": "WHEELCHAIR ROOM",
      "shape": "rectangle",
      "left": 126,
      "top": 101,
      "right": 874,
      "bottom": 899,
      "corners": [
        {
          "x": 126,
          "y": 101
        },
        {
          "x": 874,
          "y": 101
        },
        {
          "x": 874,
          "y": 899
        },
        {
          "x": 126,
          "y": 899
        }
      ],
      "across": {
        "text": "3800",
        "unit": "mm",
        "from": "dimension line"
      },
      "down": {
        "text": "4000",
        "unit": "mm",
        "from": "dimension line"
      },
      "doors": [
        {
          "left": 637,
          "top": 699,
          "right": 841,
          "bottom": 899,
          "type": "swing",
          "hinge": "right",
          "opensInto": "this room",
          "isEntrance": true
        }
      ],
      "windows": [
        {
          "left": 353,
          "top": 93,
          "right": 619,
          "bottom": 101
        }
      ],
      "furniture": [
        {
          "kind": "wardrobe",
          "label": "WARDROBE",
          "left": 402,
          "top": 122,
          "right": 599,
          "bottom": 226
        },
        {
          "kind": "bed",
          "label": "BED",
          "left": 128,
          "top": 321,
          "right": 325,
          "bottom": 679
        },
        {
          "kind": "desk",
          "label": "DESK",
          "left": 753,
          "top": 567,
          "right": 874,
          "bottom": 765
        }
      ]
    }
  ],
  "notes": [
    "All dimensions in mm"
  ]
} as unknown,
};
