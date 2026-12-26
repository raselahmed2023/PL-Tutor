## Summary

<!-- Briefly describe what this PR changes and why. -->

## Contribution Type

- [ ] New course or curriculum update (`content/courses/`)
- [ ] Video upgrade / replacement (`videos.json`)
- [ ] Further Reading curation (`readings.json`)
- [ ] Quiz bank improvement (`quizzes.json`)
- [ ] Opt-in workspace plugin (`src/components/plugins/`)
- [ ] Platform bug fix or feature (`src/`)
- [ ] Documentation update

## Verification Checklist

- [ ] Ran `npm run validate:content` cleanly with 0 errors (this also checks that `totalHours` matches the videos)
- [ ] Ran `npm run typecheck` cleanly with 0 errors
- [ ] Ran `npm run lint` cleanly with 0 warnings/errors
- [ ] Ran `npm test` cleanly with all tests passing
- [ ] Ran `npm run build` cleanly
- [ ] Ran `npm run test:migrations` if the database schema changed, and said so in the summary
- [ ] Confirmed curriculum additions comply with **CC BY-SA 4.0** and code changes comply with **MIT** (see `LICENSE`)
