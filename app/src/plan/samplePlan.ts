// The sample plan: our own drawing of the wheelchair user's room, 3.8 × 4.0 m (public/plans/wheelchair-room.png,
// made by tools/make-test-plans.py --sample; the same room as the Wheelchair user's room example), and what the
// AI reader answered for it, saved so the sample works with no network. The answer is kept exactly as Gemini
// gemini-flash-lite-latest returned it on 6 Dec 2026; it goes through the same checks and geometry as a live reading.
// The drawing is labelled as a plain bedroom, as a real plan would be; the room made from it is named `name`.
export const SAMPLE_PLAN = {
  image: 'plans/wheelchair-room.png',
  name: 'Wheelchair room',
  /** Our drawing has no compass, so the room made from it gets the example rooms' made-up direction (the window
   *  wall facing west) and is labelled as made up, rather than asking which way a drawing faces. */
  heading: 270,
  readBy: 'Gemini gemini-flash-lite-latest, saved 6 Dec 2026',
  raw: {
  "planKind": "single room",
  "rooms": [
    {
      "name": "BEDROOM",
      "shape": "rectangle",
      "left": 104,
      "top": 104,
      "right": 896,
      "bottom": 896,
      "corners": [
        {
          "x": 104,
          "y": 104
        },
        {
          "x": 896,
          "y": 104
        },
        {
          "x": 896,
          "y": 896
        },
        {
          "x": 104,
          "y": 896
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
          "left": 634,
          "top": 744,
          "right": 857,
          "bottom": 896,
          "type": "swing",
          "hinge": "right",
          "opensInto": "this room",
          "isEntrance": true
        }
      ],
      "windows": [
        {
          "left": 341,
          "top": 104,
          "right": 612,
          "bottom": 128
        }
      ],
      "furniture": [
        {
          "kind": "wardrobe",
          "label": "WARDROBE",
          "left": 401,
          "top": 124,
          "right": 599,
          "bottom": 226
        },
        {
          "kind": "bed",
          "label": "bed",
          "left": 128,
          "top": 321,
          "right": 324,
          "bottom": 679
        },
        {
          "kind": "desk",
          "label": "DESK",
          "left": 752,
          "top": 538,
          "right": 873,
          "bottom": 744
        }
      ]
    }
  ],
  "notes": [
    "All dimensions in mm"
  ]
} as unknown,
};
