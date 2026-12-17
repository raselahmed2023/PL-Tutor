export const catalogProject = {
  title: "Reconcile a catalog import",
  prompt: "Build an import that accepts valid copies, flags duplicate IDs and quarantines malformed loan dates. Include a five-row sample with one duplicate and one invalid date. Submit the SQL, accepted and rejected row counts, and a short explanation of how a rerun avoids duplicating records.",
  rubric: [
    {criterion:"Valid typed staging and sample input",points:25},
    {criterion:"Correct duplicate and date checks",points:35},
    {criterion:"Idempotent rerun",points:25},
    {criterion:"Reconciled counts and explanation",points:15},
  ],
};

export const wayfindingProject = {
  title: "Prototype a wayfinding system for a gallery",
  prompt: "Use one modular grid to design a gallery entrance sign and a reading-room direction sign. Adapt your geometric motif to both sizes without obscuring the route. Submit an annotated grid, two scaled sign layouts, a grayscale contrast check and the result of one reader test. Identify one change you made after the test and show the before and after versions.",
  rubric: [
    {criterion:"Consistent grid, spacing and scaled dimensions",points:25},
    {criterion:"Readable type hierarchy and clear directions",points:25},
    {criterion:"Geometric continuity across both signs",points:25},
    {criterion:"Contrast evidence, reader feedback and justified revision",points:25},
  ],
};
