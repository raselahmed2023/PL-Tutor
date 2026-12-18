import { validateAllCourseBundles } from "../src/lib/course-content";

const { bundles, issues } = validateAllCourseBundles();

if (issues.length) {
  console.error(`Content validation failed with ${issues.length} issue(s):`);
  for (const issue of issues) {
    console.error(` - [${issue.course}/${issue.file}] ${issue.message}`);
  }
  process.exitCode = 1;
} else {
  const totalClasses = bundles.reduce((sum, b) => sum + b.videos.items.length, 0);
  const totalReadings = bundles.reduce(
    (sum, b) => sum + b.readings.items.reduce((s, r) => s + r.resources.length, 0),
    0,
  );
  const totalQuizzes = bundles.reduce((sum, b) => sum + b.quizzes.quizzes.length, 0);
  console.log(
    `Validated ${bundles.length} courses (${totalClasses} classes, ${totalReadings} reading links, ${totalQuizzes} module quizzes) with 0 errors.`,
  );
}
