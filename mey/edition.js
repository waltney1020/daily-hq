/* Edition settings: everything that makes this copy of Op-Lock In Mey's instead of James's.
   app.js reads window.EDITION; anything left out falls back to the original behaviour. */
window.EDITION = {
  id: "mey",
  owner: "Mey",
  version: "Mey · v14",
  storeKey: "oplock.mey.v1",
  focus: "nursing",
  food: { kcal: 2200, prot: 120 },
  graduation: "",
  shortcuts: [
    { name: "Canvas", tile: "C", bg: "#E13F2B", fg: "#fff", url: "https://www.instructure.com/canvas/login" },
    { name: "ATI", tile: "ATI", bg: "#1B5FAA", fg: "#fff", url: "https://www.atitesting.com/login" },
    { name: "UWorld", tile: "UW", bg: "#2C6E91", fg: "#fff", url: "https://nursing.uworld.com/" },
    { name: "Quizlet", tile: "Q", bg: "#4255FF", fg: "#fff", url: "https://quizlet.com/" },
    { name: "Drug guide", tile: "Rx", bg: "#2E7D5B", fg: "#fff", url: "https://www.drugs.com/" },
    { name: "Calendar", tile: "31", bg: "#FFFFFF", fg: "#1A73E8", url: "https://calendar.google.com/" },
    { name: "YouTube", tile: "▶", bg: "#E62117", fg: "#fff", url: "https://www.youtube.com/" }
  ]
};