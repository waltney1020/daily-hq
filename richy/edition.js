/* Edition settings: everything that makes this copy of Op-Lock In Richy's instead of James's.
   app.js reads window.EDITION; anything left out falls back to the original behaviour. */
window.EDITION = {
  id: "richy",
  owner: "Richy",
  version: "Richy · v1",
  storeKey: "oplock.richy.v1",
  focus: "trading",
  food: { kcal: 2400, prot: 140 },
  dogs: { list: [{ id: "girl", name: "Girl", weight: "", sensitive: false, factor: 1.4, wlog: {} }], log: {}, freezer: 0, kibbleKcal: 350 },
  tasks: [
    { t: "Dog: daily check-in", time: "9:00 PM", g: "Evening", link: "dogs", note: "Log what she ate, water, stool, urine and energy. The app uses it to set tomorrow's fresh-food ratio." }
  ]
};
