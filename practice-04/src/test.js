import { validateTaskDraft } from "./form-validation.js";

console.log(validateTaskDraft(
  { id: "20", title: "  Изучить localStorage  ", priority: "high" }, []
));
console.log(validateTaskDraft(
  { id: "20", title: "   ", priority: "high" }, []
));