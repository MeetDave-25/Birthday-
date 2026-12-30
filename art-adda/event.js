/* =========================================================
   EDIT THIS FILE to change anything about the event.
   Every page (website, badge, host desk) reads from here.
   ========================================================= */
window.EVENT = {
  name: "Art Adda",
  date: "2027-01-01",   // year-month-day
  time: "1:00 PM onwards",
  venue: "",            // "Seminar Hall, Block B". Empty hides it
  contact: "",          // "Questions? WhatsApp 98xxxxxx10". Empty hides it

  // Where registrations are saved (Supabase, table "adda_registrations"). Leave url empty to switch saving off.
  // The publishable key is safe to show: it can add a registration but never read one. Never put a secret key here.
  save: {
    url: "https://gsqlhynfwrjqjzfeyskz.supabase.co",
    key: "sb_publishable_0AxKZBGOrSA0wiU7Aq0-iw_WS7HRyMu",
  },

  // Skills students can teach or learn. Keep the id once people have registered.
  // "art" picks the drawing: knitting cooking baking stitching candle crochet mehendi painting
  skills: [
    { id: "knitting", art: "knitting", name: "Knitting", text: "Cast on, find your rhythm and start a small square." },
    { id: "cooking", art: "cooking", name: "Cooking", text: "Share a quick recipe that everyone can make again at home." },
    { id: "baking", art: "baking", name: "Baking", text: "Mix, bake and ice. Tasting is part of the lesson." },
    { id: "stitching", art: "stitching", name: "Stitching", text: "Sew a button, fix a hem or make a little pouch." },
    { id: "candle", art: "candle", name: "Candle making", text: "Melt, scent, colour and pour a candle of your own." },
    { id: "crochet", art: "crochet", name: "Crochet", text: "One hook, one yarn and your first flower." },
    { id: "mehendi", art: "mehendi", name: "Mehendi", text: "Hold the cone, practise on paper, then try a hand." },
    { id: "painting", art: "painting", name: "Painting, doodling and sketching", text: "Fill a page with anything, from quick doodles to colour." },
  ],

  // Suggested running order: change it to suit your day.
  schedule: [
    ["1:00", "Check in and wear your badge", "Show your badge, meet people and find the tables you signed up for."],
    ["1:15", "Meet the teachers", "Each student teacher gets one minute to show what they do and what you'll try."],
    ["1:30", "Round one", "Sit at your first table. Start small, make mistakes and ask everything."],
    ["2:15", "Swap and snack", "Taste what the cooking and baking tables made, then change tables."],
    ["2:30", "Round two", "Pick up a second skill. Teachers can swap in here and become learners."],
    ["3:15", "Show what you made", "Everything goes on one long table. Walk around, clap and take pictures."],
    ["3:45", "Thank the teachers", "A cheer for everyone who taught, and one big group photo."],
  ],
  scheduleNote: "Timings may shift a little on the day.",
};
