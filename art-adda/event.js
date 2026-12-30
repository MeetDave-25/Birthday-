/* =========================================================
   EDIT THIS FILE to change anything about the event.
   Every page (website, badge, host desk) reads from here.
   ========================================================= */
window.EVENT = {
  name: "Art Adda",
  date: "2027-01-01",   // year-month-day
  time: "2:00 PM onwards",
  venue: "",            // "Seminar Hall, Block B". Empty hides it
  contact: "",          // "Questions? WhatsApp 98xxxxxx10". Empty hides it

  // Where registrations are saved (Supabase). Leave url empty to switch saving off.
  save: {
    url: "https://szyqohmqucktwodomfsc.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN6eXFvaG1xdWNrdHdvZG9tZnNjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNTQyNTMsImV4cCI6MjEwNzgzMDI1M30.WpLCbyf4QvP9est49LMMq6X8NqNC2hGgtZ9WbH02QeA",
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
    ["2:00", "Check in and wear your badge", "Show your badge, meet people and find the tables you signed up for."],
    ["2:15", "Meet the teachers", "Each student teacher gets one minute to show what they do and what you'll try."],
    ["2:30", "Round one", "Sit at your first table. Start small, make mistakes and ask everything."],
    ["3:15", "Swap and snack", "Taste what the cooking and baking tables made, then change tables."],
    ["3:30", "Round two", "Pick up a second skill. Teachers can swap in here and become learners."],
    ["4:15", "Show what you made", "Everything goes on one long table. Walk around, clap and take pictures."],
    ["4:45", "Thank the teachers", "A cheer for everyone who taught, and one big group photo."],
  ],
  scheduleNote: "Timings may shift a little on the day.",
};
