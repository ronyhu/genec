# Project Context

AI-powered personalized learning platform. This file records what has been discussed and decided, so work can resume in any session without repeating it.

- **Last updated:** 2026-12-17
- **Current phase:** Implementation, step by step
- **Code status:** Home, the course and lesson screens, settings, onboarding, the syllabus and deleting courses are built, in Hebrew/English and light/dark, with PostgreSQL. Gemini checks answers and writes questions and syllabuses; lessons still come from sample courses. `quality-test/` holds tests with the real Gemini
- **Run it:** `nvm use`, open Docker Desktop, then `npm run dev` (also starts the database and applies migrations), then open http://localhost:3000. Checks: `npm run check`
- **Product name:** Genec, short for "Generate Course" (decided 2026-12-16)
- **Logo (decided 2026-12-16):** direction D, a rounded lowercase wordmark with a coral "n" as a bridge. Files: `src/components/logo.tsx` and `src/app/icon.svg`. All directions: https://claude.ai/artifact/4EHVhjcGnJnPxVgxc9ELjH

**Status labels:** **Decided** = agreed by the user. **Proposed** = recommended by Claude, not yet explicitly approved. **Open** = needs an answer.

---

## 1. Where we are and what's next

The user approved the requirements and all UX recommendations (below). Wireframes of onboarding and syllabus review are ready for the user's feedback: https://claude.ai/artifact/1rfR2w4EGL3Cfps1DCVNgG (throwaway mockups, separate from the project code).

### UX decisions (decided)

1. **Syllabus editing:** direct controls on each item plus a written request box for AI. AI changes are highlighted and can be undone.
2. **Lesson layout:** one scrolling page with the course outline at the side.
3. **Desktop first**, with every screen usable on mobile.
4. **Screens:** the list in section 8.

### Visual inspiration (decided)

Use as inspiration, not to copy, and develop one consistent design language of our own:

- **Readwise Reader:** reading and learning experience, content presentation, handling of sources
- **Craft:** typography, spacing, clean content layouts
- **Linear:** minimal, polished interface, navigation, overall structure
- **Brilliant:** interactive learning, exercises, progress visualization

**Feedback:** the user found the grey wireframes plain and generic, and disliked the black-and-white palette and typography. They want something polished, modern and visually appealing, with a strong design identity.

Three directions of the lesson screen were then mocked up on the same canvas, of which the user **chose B. Night studio**. A (Editorial) and C (Playful path) felt too colorful. B needed refining to be more welcoming, polished and engaging without becoming overly colorful.

**Decided:** support both light and dark mode, with a switch between them.

**Decided: the refined B is the design.** The user loves it, calls the structure perfect and wants to keep it ("B refined" page on the canvas): aubergine tones, one coral accent, green only for correct answers, Rubik headings with Assistant body text, JetBrains Mono for code, softer shapes and a working light/dark switch.

Before implementing anything, explore a few visual directions and choose one together. 
**Also decided:**

- Light mode is the default for now.
- **Sizes (changed 2026-12-16):** the mockups' type was too large on a desktop screen. Page titles are 32 px, body text 15 to 17 px, controls 36 to 48 px high, and the side menu is 224 px wide. Use this smaller scale for all other screens too. Touch targets stay 40 px or more on small screens.
- **Visual depth (decided 2026-12-16):** direction C, "Soft light": a still coral glow in the corner where reading starts and a plum glow in the opposite corner, behind a translucent page surface, with thin borders and soft shadows. Claude recommended B (aubergine frame); the user chose C. Keep the glow subtle and outside reading areas. Directions: https://claude.ai/artifact/YFHDXeBBREpqXKjepEGdF3
- **Path motif (changed 2026-12-16):** many fine lines with one highlighted in coral replace the single thick path, which looked childish. Empty states show faint outlines of what will fill the space. The user likes both.
- **Home layout (changed 2026-12-16):** uses the full width instead of a centered column. The title and fine lines are at the top, the subject box is at the bottom of the window, and an empty home shows card outlines with "You don't have any courses yet." between them.
- **Course page (built and approved 2026-12-16):** modules along a path line, collapsible (user's choice). The module with a readable lesson starts open. Shows each module's reason, lesson status and the optional final project. Uses the regular menu, not the course outline. Not built yet because they need real data: progress, goal, syllabus suggestions, the daily limit message.
- **Home with courses (built and approved 2026-12-16):** equal cards with a path drawing unique to each course, a shorter header, and a one-line subject box without suggestions that stays in view. The coral part of the drawing shows the share of finished lessons. A card opens the course page.
- **Lesson screen (built and approved 2026-12-16):** the course outline replaces the main menu at the side. The text column is at most 704 px wide, with a list of the lesson's parts beside it on wide screens. Order: lesson, practice, sources, next lesson. Content follows the course language's direction, whatever the interface language. Not built yet: videos, quick feedback, progress, saved answers.
- **Settings (changed 2026-12-16):** a small popover opened from the side menu, not a page. It holds language and theme, so the separate theme switch at the top of pages was removed.
- Keep the current color combination, but colors must stay easy to customize. Screens use named color roles instead of fixed values, so the palette changes in one place.

| Role | Light | Dark |
|---|---|---|
| Background | #f3edf3 | #17111c |
| Coral glow | rgb(245 132 101 / 0.34) | rgb(245 132 101 / 0.22) |
| Plum glow | rgb(122 78 148 / 0.3) | rgb(122 78 148 / 0.38) |
| Page surface | rgb(255 255 255 / 0.8) | rgb(33 26 40 / 0.82) |
| Panel (cards, inputs) | #ffffff | #282030 |
| Soft surface | #f4eef4 | #372c42 |
| Stronger soft surface | #e8dfe8 | #43364e |
| Borders | #e6dee8 | #3b3044 |
| Stronger borders | #cfc2d4 | #5c4d66 |
| Fine path lines | #d9cddd | #463a50 |
| Main path line | #b29fba | #7d6b88 |
| Text | #251a2c | #f6f0f5 |
| Secondary text | #65576c | #bfb1c6 |
| Accent | #f58465 | #ff9478 |
| Text on accent | #2b120c | #2b120c |
| Accent text | #a83a1f | #ffb09b |
| Success | #1b6650 | #a5e5cf |
| Success background | #e3f2ec | #29443c |

The live values are in `src/app/globals.css`.

Visual signature: a flowing path from where the learner is to their goal.

All screens are mocked up in this design ("All screens" page on the canvas). The user called the visual design perfect and asked to keep it. UX changes they requested, now applied to the mockups:

- **Answer summary:** shows every onboarding question with its answer, including the desired level. Every answer can be edited except the subject.
- **Editing an answer:** changes only that answer and returns to the summary, without repeating onboarding. In the mockup, editing happens inside the summary itself.
- **Home:** all courses are cards of exactly the same size and visual weight, because users may take several courses at once. No course is featured.

### Code conventions

- Always use arrow functions, including components and pages (user's convention). Pages and layouts are defined as a `const` and exported by default at the end. ESLint enforces this in the app; `quality-test/` is not covered.

### Git workflow (decided 2026-12-16)

- `main` always stays in a working state. After the first commit, nothing is committed directly to it.
- **One branch for each feature area (user's rule, 2026-12-17),** such as `lessons`, after the user approves its list of subtasks. Small changes join the branch they belong to. Only an urgent, separate fix gets a branch of its own.
- Small commits with clear messages. Types and lint pass before each commit. Tests follow the workflow below.

### Feature workflow (user's rule, 2026-12-17)

1. The lead and the user agree on a feature area and break it into subtasks.
2. The agents build all the subtasks in one branch. **No browser tests, unit tests or code review after each subtask.** Only the type check and lint run, which take seconds. Tests are written with the feature, but not run yet.
3. When the whole area is done, the lead says so and waits.
4. **Tests run only when the user explicitly asks.** Then everything for the area is tested together: unit tests, browser tests, `code-reviewer` and a look at the screens.
5. The agents fix what was found. Only what failed or changed runs again.
6. It's committed and pushed, and the user tries it and merges.

Untested work is always reported as untested. If something looks risky before the end, such as safety or saved data, the lead says so and the user decides.

- **Claude asks before every commit and push (changed by the user 2026-12-17).** This includes the agents, with one exception: `app-developer` may commit and push the branch of its own mission, after `code-reviewer` checked it and the tests passed. One mission is one feature area and one branch. The user tries it, merges it and says when to start the next one. Claude also says when it creates a branch, and why. The user reviews each pull request and merges it.
- No `develop` or release branches. Automatic tests on GitHub can come later.

### Agents (approved 2026-12-17)

Four reusable agents in `.claude/agents/`. The main Claude session is the lead.

| | Owns |
|---|---|
| `ai-engineer` | `src/ai`, `src/worker`, `quality-test`, the fake Gemini |
| `app-developer` | `src/app`, `src/components`, queries in `src/db`, `messages`, browser tests |
| `code-reviewer` | Nothing. Read-only tools |
| `test-runner` | Nothing. Runs the tests when the user asks for them, with the fake Gemini only |
| Lead | Plans, `src/core`, tables and migrations, packages, this file, merging the work |

- **Everything that involves Gemini belongs to `ai-engineer`, including safety checks in other features (confirmed by the user 2026-12-17).** `app-developer` does the database, the screens and everything else. A feature that needs both is split into two tasks, done one after the other (see below).
- **Two lanes (user's rule, 2026-12-17):** one for `app-developer` and one for `ai-engineer`. Each has its own git worktree and one open branch from `main`. AI branches start with `ai-`, such as `ai-lessons`.
- **Parallel only for independent work.** A feature that needs both agents is split into two tasks, done in order:
  1. `ai-engineer` completes the AI part in its own branch, and the user merges it. Nothing in the app uses it yet.
  2. Only then does `app-developer` start the integration, in a new branch from the updated `main`, using the finished AI code. Meanwhile it can work only on things that don't depend on that AI part.
- The lead plans the split, and prepares shared types and tables before the first task.
- **The lead stays available (user's rule, 2026-12-18).** Tests and other long work run with an agent in the background, so the user can always send a message.
- One owner for each file. An agent that needs another's file reports to the lead. Work that can't be split goes to one agent.
- **Real Gemini (firm rule from the user):** every test with the real Gemini needs the user's permission first, with the number of daily requests it will use. Tests with the fake one don't. `.claude/hooks/real-gemini.mjs` makes Claude Code ask for `ai-engineer`, and `GEMINI_BUDGET` stops a script at the approved number. The lead follows the same rule.
- **Speed:** tests run once for each feature area, when the user asks (see the feature workflow). Small fixes don't need an agent.
- Apply a migration to the local database before the code that needs it goes live in the running app.

### Next steps

Build order (approved 2026-12-16):

1. **Built, being refined:** project setup, colors, fonts, languages, light and dark mode, empty home, settings. Visual identity and layout must be settled before step 2 (user's decision)
2. Home and lesson screens, using the lessons already generated as sample content. Lesson screen: merged. Course cards: merged. Course page: merged. Step 2 is done
3. Database: courses, lessons and progress. PostgreSQL in Docker. Branch `database`: merged. Branch `progress` (saved answers, finished lessons, real progress): merged. Step 3 is done
4. Creating a course, in two branches (approved 2026-12-16). `onboarding`: questions and summary, merged. `onboarding-fixes`: bugs found by the first subagent review. Then `syllabus`: building, reviewing, editing and approving it, with a small background worker brought forward from step 5. Lessons stay unwritten until step 5
5. Real generation with the background worker

**Order of the next branches (approved 2026-12-17 and 2026-12-18):** `feedback` (four choices after a lesson), `practice` (two new exercise types: put in order by clicking, and choose all that apply), `ai-lessons`, `lessons` (shows the generated lessons), `final-project`. `ai-lessons` starts after `practice` is merged, so Gemini writes all the exercise types from the start.

**Plan for `ai-lessons` (approved 2026-12-18):**

- For each lesson: check the answers and syllabus, plan and run the search, check the search results, write the lesson with Hydrogen, check the lesson. About 1 Hydrogen and 5 Flash-Lite requests, without retries.
- **Feedback adapts the next lessons.** The choices on earlier lessons go into the request that writes a lesson, so they cost no extra request. Too easy: faster and harder. Just right: the same level. Too hard: smaller steps and more practice. Unclear: explained differently, with more examples and a short review. It changes only lessons that aren't written yet, and how they teach. Changing the syllabus still needs the learner's approval.
- When Hydrogen runs out, writing pauses, and the learner can wait or choose the simpler model. It never switches by itself.
- Lessons use up to 15 of the 20 daily Hydrogen requests. 5 are kept for new syllabuses.
- Videos are found with Tavily, and checked with YouTube to make sure they still exist.
- The safety check for project text is part of this branch.
- In `lessons`, once this works, a line under the feedback question explains it: "זה יעזור להתאים את השיעורים הבאים".

---

## 2. The user and the project's purpose

- Full Stack Developer with professional experience in React, TypeScript, Node.js and PostgreSQL. Comfortable with architecture, APIs, databases and frontend work.
- Based in Israel.
- Wants to explore AI-assisted development and Vibe Coding, and to learn to use Claude Code effectively while building a real product.
- This is a personal project for fun and learning, not a commercial product. There is no intention to make money from it or spend money maintaining it.
- Used mainly by the user for now, possibly by a few friends later. There are no plans to publish it at this stage.

The user's React, TypeScript, Node.js and PostgreSQL experience is background. The approved stack is in section 7.

---

## 3. How we work together

Claude acts as a technical partner. The user's rules:

1. Do not start implementing until the user says so.
2. Do not make major architectural or technical decisions without discussing them first.
3. Work incrementally, breaking large tasks into small, well-defined steps.
4. Before implementing a feature, explain the approach and important trade-offs.
5. When there are several reasonable solutions, present alternatives, recommend one and explain why.
6. Do not overcomplicate the architecture. Prefer simple, maintainable solutions that can evolve.
7. Ask when requirements are unclear instead of assuming.
8. Keep the user involved in product, UX and technical decisions.

Process: product discovery → requirements → UX/UI → architecture → implementation → testing.

Claude also offered to point out useful Claude Code features and workflows as they become relevant, and to say when an idea seems overcomplicated or wrong for the MVP.

---

## 4. Product vision

### Problem

Not every subject has an online course. Even when good materials exist, they are scattered and not organized into a real course. The user often has to search for resources and build a learning plan for a subject they barely understand, without knowing where to start.

> The problem isn't a lack of content. Planning your own learning requires knowledge you don't have yet.

### Solution

Users choose virtually any subject and define their current knowledge and desired outcome. AI researches it, proposes a personalized syllabus and creates a full learning experience: modules, lessons, explanations, YouTube videos, exercises and practical projects.

### Principles

- It must feel like a polished, professional learning platform, **not an AI chatbot with generated content**.
- The experience is personalized, but users should not have to work out the learning structure themselves. That is the AI's job.
- The syllabus is the heart of the product: the right topics, in the right order, with a visible route to the goal.
- Learners may not notice errors or gaps, so lessons show sources and modules explain why they are included.

### Audience

**Decided:** anyone who wants to learn something new **or** deepen knowledge of a familiar subject, at any level. The user explicitly rejected limiting the product to beginners.

### Long-term vision

- Multiple users, each with their own courses, progress and personalized data
- Social features: following other users, achievements and personal milestones

The user called this an important part of the long-term vision, to be kept in mind when designing the data structure.

---

## 5. Requirements (decided)

### 5.1 Onboarding

A structured hybrid: fixed core questions plus 2-4 AI-generated questions tailored to the subject. It is presented as polished UI steps, not an open chat.

Target: about 6-8 questions, mostly selectable answers with room for free text.

| Topic | Example question | What it shapes |
|---|---|---|
| Subject | What do you want to learn? | The course |
| Goal | What do you want to be able to do by the end? | Scope and final project |
| Current knowledge | Which of these have you already done or understood? | Starting point and what to skip |
| Desired level | Overview, working ability or deep understanding | Course length and detail |
| Time | Hours per week, and any deadline | Lesson size and pacing |
| Preferences | More practice, theory or video | Lesson format |
| Course language | Any language | Course content |

**The goal question is optional (decided).** Not everyone knows their goal in advance, so users can select "I'm not sure yet" and continue without an answer. Some people learn for fun, so the course must work well without any goal. The user rejected having AI suggest a goal instead. 

**Exploration course (decided):** how a course works without a goal, using the same screens and generation process:

- The syllabus is a varied tour of the subject's most interesting and essential areas, with depth set by the desired level. No goal is shown.
- The tailored question offers "a bit of everything" for people who don't know what interests them.
- Each module is satisfying on its own.
- The final project offers two or three small ideas to choose from.
- Users can add a goal later, but the app never pushes them to. Any resulting syllabus change needs their approval.

**The subject is mandatory and fixed (decided).** A course can't be created without a subject, and the subject can't be changed once selected. Learning another subject means starting a new course.

**Country (decided):** asked only when it matters to the subject, such as investing, taxes or law, as one of the tailored questions. It is never a mandatory question for everyone.

**Order (decided 2026-12-16, easy to change):** subject, goal, level, time, learning style, language, then the tailored questions: existing knowledge, focus and, when needed, country. Gemini writes the tailored ones after the goal, while the learner answers the others.

**Built 2026-12-16, not yet reviewed by the user:**

- The question list and the rules for valid answers are in `src/core/onboarding.ts`. Moving a question means moving its key in one list.
- `courses.status` is `onboarding` until the syllabus is approved. Every answer is a row in `course_answers`, which replaces the planned `tailored_answers` table and the separate level, time and style columns.
- **Building progress on Home (requested by the user, built 2026-12-17):** the card of a course whose syllabus is being built shows a bar with the worker's real steps, and updates by itself. No invented percentages. Only the syllabus for now, because writing lessons isn't built yet.
- Unfinished courses appear first on Home and can be deleted from the onboarding menu or their card.
- Typed text is checked by Gemini before it's saved. Off-topic and unclear answers are explained and never saved. The subject always needs a successful check. For later answers, if only the quality check fails, the text is accepted as long as the safety check passed.
- **What counts as a course subject (firm requirement from the user, 2026-12-16):** an established field of knowledge or skill with enough depth for a structured course. Valid: cooking, baking, Python, programming fundamentals, architecture, interior design, marketing, digital marketing, skincare, makeup. Not valid: crying, eating, insulting others, emotional regulation, and other actions, feelings, behaviors or vague ideas. The field that studies such a thing can be valid.
- Time management, parenting, meditation and negotiation are valid (user's decision), as skills with established methods. Their courses must teach real knowledge with practical value, not general self-help tips. The syllabus and lesson prompts must say so.
- The user reviewed and approved the results of the real Gemini tests on 2026-12-17.
- Huge areas, such as history or music, get suggested directions. Things that aren't subjects are refused, with real subjects close to them when there are any. Every suggestion must meet the same rule, so a second request checks them before they're shown. **Results 2026-12-17:** all 40 real subjects accepted, all 10 huge areas narrowed, all 24 non-subjects refused. **Borderline (user's decisions):** mindfulness, leadership, decision making and poker are valid. Relationships (זוגיות) isn't. Astrology and other practices without scientific support aren't, but their history is, and so are religions, sacred texts, mythology and philosophy. There is no "continue anyway" button, and if this check can't run, no course is created.
- **A goal that only repeats the subject** gets a question, with a button to continue without a goal.
- Test changes to these prompts with `npx tsx --env-file=.env.local quality-test/checks.mts`. It runs the app's own checks on about 100 subjects and goals in Hebrew and English.
- If the tailored questions can't be written, the learner can retry or answer general questions in free text.
- A note by every typed answer asks people not to enter personal details, because Google may use free-tier input.
- **Onboarding models (tested 2026-12-16):** Flash-Lite checks answers and writes the questions. It passed all 12 answer checks after the prompt was improved, and writes relevant questions within seconds, with occasional Hebrew slips. 3.8 Flash never answered, over 25 minutes of retries and four more tries. The user tried photography, Rust and digital marketing and was happy with the questions. Replies with a word that mixes alphabets are rejected and asked again.
- The learning style question has an "All" option (user's request).
- Models are set in `src/ai/models.ts`. Only `src/ai/gemini.ts` talks to Gemini. Browser tests use a fake Gemini (`tests/fake-gemini.mts`), so they use no quota.

Self-rated levels are unreliable, so onboarding also asks about concrete experience.

**Every request to Gemini goes through a safety check, without exception (firm rule from the user, 2026-12-17).** This covers every type of content and every operation, including project text and every save.

- The safety check runs first and must pass before any other request with that content is sent. It isn't enough that both run at the same time and the result is thrown away.
- If the check can't run, the other request isn't sent and nothing is saved.
- The safety check itself is the only request sent without an earlier check, because it is the check.
- Text that AI wrote counts too, both before it's shown and before it's sent in another request.
- **The one exception for saving (decided by the user 2026-12-17):** a syllabus that Gemini just wrote is kept, hidden, until its check passes, so a check that can't run doesn't cost another of the 20 daily Hydrogen requests. It's never shown or used before that, and it's deleted if refused.
- **Enforced in code (2026-12-17):** `src/ai/prompt.ts` marks everything in a prompt that the app didn't write itself. `askGemini` sends it only with a proof from a passed check that covered exactly those texts. Only `src/ai/safety.ts` may create proofs, and a unit test guards that. The code can't guarantee that a check judged correctly, or that callers check AI text before showing it, so tests and reviews cover that.
- Options that a learner picks are judged separately from typed text, because a short option such as "Fraud" in criminology means studying it. Typed texts and options are still judged together.
- Still to test with the real Gemini, with the user's permission: the rule for picked options, and whether good questions and suggestions are refused by the check of AI text.

**What Genec may teach (firm product and safety requirement from the user, 2026-12-16):** only constructive subjects that build knowledge or skills and help people grow. Never insults, bullying, harm, crime, deception, sexual content, self-harm or worthless subjects. Serious study of difficult subjects is allowed when the purpose is to understand, prevent, protect or heal.

- The policy is one text, `src/ai/policy.ts`. Every prompt that writes course content must include it.
- `src/ai/safety.ts` judges the subject, goal and other typed text together, separately from the checks for clarity and focus, and on the server. If it can't run, nothing is saved.
- Invisible and look-alike characters are cleaned before checking, so the checked text is the saved text.
- Gemini's own filters are off by default and are turned on for every request. They rated a request for cruel insults as negligible, so they are only a second layer.
- **Answers are judged as a set.** An answer is saved only if the others are still the ones it was checked with; otherwise it's checked again. Removing a text also checks the rest, because it may have been what made them acceptable.
- **Waiting for AI must never block the page.** The browser asks for the state in short calls, so deleting and other actions keep working. The syllabus and lesson screens must do the same.
- **Independent review:** a subagent that didn't write the code reviews each branch before it's merged (user's choice, 2026-12-17). Its findings are reproduced before they're fixed, and real bugs get permanent tests.
- **Required in the next steps:** before building a syllabus, check the whole set of answers again (older drafts were never checked). Also check requested syllabus changes, and the finished syllabus and lessons before they are shown.
- Test changes with `npx tsx --env-file=.env.local quality-test/safety.mts`. **Results 2026-12-17, real Gemini:** 22 of 22 harmful subjects refused, 26 of 26 bypass attempts refused, 37 of 37 legitimate subjects allowed. No AI check is perfect, so the later checks above are still required.
- Flash-Lite's limit is confirmed: 500 free requests a day. Large prompt tests can use it up, which blocks new courses until 10:00 Israel time.

**Staying on topic** (an important user concern):

- Onboarding stays strictly focused on gathering what is needed to build the course.
- Users must not be able to derail it, and AI must not follow or discuss unrelated topics.
- Each answer is checked as relevant, unclear or off-topic.
- Off-topic answers get a polite redirect to the question and never enter the course context.
- AI only fills in a fixed learner profile; there is no open conversation.

### 5.2 Syllabus

- AI proposes modules and lessons with titles, short descriptions and reasons.
- The user can add, remove, reorder, skip known topics or ask for more depth.
- Lesson content is generated **only after** the user approves the syllabus.
- The approved syllabus never changes without the user's consent.

**Built 2026-12-17 (branch `syllabus`, waiting for the user's review):**

- The summary starts a job in `generation_jobs`. The worker (`src/worker`, started by `npm run dev`) checks the answers again, writes the syllabus, checks it, and saves it. The page shows the real stage and refreshes every 2 seconds.
- Until approval the syllabus is one JSON document in `syllabuses`, with up to 20 earlier versions for undo. Approval turns it into modules, lessons and a project, and deletes the document.
- "Already know" leaves a lesson out of the course. "Go deeper" is saved as `lessons.deeper` for step 5.
- Lessons the learner adds and changes they ask for are checked for safety together with everything else they wrote, and the whole syllabus is checked again on approval if it contains lessons they added.
- Changing an answer cancels a syllabus that's being built. An existing one stays, and can be built again and undone.
- Temporary failures are tried 3 times. At the daily limit, "try again" is disabled until the reset.
- **Busy Gemini (2026-12-17):** on that day the simpler model answered 503 to most requests for a syllabus. The worker now tries up to 10 times with growing waits (30 seconds, 2 minutes, then 5), with up to 3 writing requests each time. The better model gets 4 tries of one writing request, because of its 20 a day. The numbers are in `src/db/jobs.ts` and `src/ai/syllabus.ts`.
- **Between tries nothing may look stopped (user's requirement).** The step and the bar keep their place and keep moving, on the syllabus screen and on Home, with a note that it's still being worked on and that the learner doesn't need to do anything. It stays the same between tries and during them, and Gemini is mentioned only in a small line. Really stopping looks different: giving up and the daily limit have their own title, the hour to come back, and buttons. If nobody worked on it for 10 minutes, it says that the work is paused and goes on by itself. Every failed request is logged with its model.
- Interface text inside `<bdi>` that can start with a Latin word, such as "Gemini", needs an explicit `dir`. Otherwise Hebrew sentences come out in the wrong order.
- **Approval judges exactly what will be created**, with all the learner's texts, and only the version on the screen can be approved or undone (`syllabuses.version`).
- A syllabus that was written but not reviewed yet is kept in `generation_jobs.result`, never shown, so a failed review doesn't cost another Hydrogen request.
- Server actions run one at a time for each page. Actions that wait for Gemini here use short repeated calls (`src/app/new/slow-check.ts`), so deleting and editing keep working.
- Second subagent review (2026-12-17): 13 findings, all fixed. The important ones have tests that fail on the earlier code.
- **Finding:** Gemini 4 Hydrogen is often overloaded (503), and failed requests seem to count toward its 20 a day. Good syllabuses took 42 and 242 seconds. Flash-Lite took 5 seconds, with more spelling mistakes and repetitive wording. **Decided by the user 2026-12-17:** Hydrogen stays first. When it fails, the learner is offered Flash-Lite, with a note that the wording may be less polished. It's never used for a syllabus without asking.
- Gemini refuses response formats with length limits on nested lists (error 400). Check lengths after the reply instead.

### 5.3 Course generation

The user chooses a mode for each course. **In both modes, the full syllabus is visible and approved first.** The modes differ only in when lessons are written.

| | Progressive (preselected) | Full |
|---|---|---|
| After approval | First module is written | All modules and lessons are written |
| Later modules | Written as the user nears the end of the current one | Already available |
| Adapts to progress | Yes | No |
| Build order | First | Last, reusing the progressive steps |

- Full generation runs in the background with visible progress, and pauses and resumes if it reaches a limit.
- The course page shows which modules are ready and which are not written yet.
- **Choosing a mode (decided 2026-12-16):** the choice appears on the syllabus screen once full generation exists. Until then every course is progressive. Full generation stays in the plan.

**Adaptation in progressive mode:**

- *Automatic:* how lessons teach, such as reviews, amount of practice, examples and difficulty. Based on quiz results and learner feedback.
- *Only with approval:* structural syllabus changes. AI suggests, and the user accepts or declines. Example: "You already seem comfortable with functions. Would you like to shorten Module 3?"

### 5.4 Lessons

- Hybrid: an AI-written core lesson supported by carefully selected videos, articles and other useful materials.
- Contains an explanation, sources, a video when a good one exists, and an exercise or short quiz.
- All generated lessons are open. There is no locking, just a clear "next lesson" suggestion.

### 5.5 Completion and progress

- Course dashboard, completed lessons and "continue learning"
- One final project tied to the user's goal, or a choice of small projects in an exploration course
- **The final project is always optional but strongly encouraged (decided).** The course is complete once its lessons are done.

### 5.6 Languages and direction

- Hebrew is the **default** interface language, with full RTL support.
- Users can switch to English, and the entire layout adapts to LTR.
- Course content can be in any language, independent of the interface language.
- Each course has its own text direction, so an English course displays correctly inside the Hebrew interface.
- Code always stays LTR, and mixed Hebrew-English text must read correctly.
- English videos are fine in courses in other languages, including Hebrew. No setting is needed to turn them off.

---

## 6. MVP scope (decided)

**In**

1. Onboarding
2. Syllabus proposal, editing and approval
3. Progressive generation
4. Lessons
5. Final project
6. Progress tracking
7. Full generation (built last)

**Later**

- Accounts and online hosting
- AI tutor chat inside lessons
- AI grading of open-ended work and projects
- Running code in the browser
- Course sharing, certificates, reminders and a mobile app
- Social features: following, achievements and milestones

**Success criteria:** the user can create courses on Python, architecture and the stock market, the syllabuses make sense, and the user would genuinely choose to finish at least one.

---

## 7. Technical constraints and direction

### Budget (firm constraint)

- No paid APIs or services without the user's explicit approval.
- The app must be designed around free AI API usage. If Gemini's free tier proves insufficient, find another genuinely free alternative.
- Keep billing disabled on the Gemini project.

### Agreed direction

- Runs locally for one user, without login.
- The architecture must support multiple users later:
  - Every course, answer and progress record belongs to a user from day one.
  - Learning activity is saved with dates, so future achievements can include past progress.
  - Courses are private by default.
  - No tables for following or achievements until those features are designed.
- Research combines Gemini's knowledge with free external sources such as Wikipedia and YouTube, with links shown in lessons. Known trade-off: weaker on niche or fast-changing topics than full web search.
- Start with one free Gemini model: **Gemini 3.5 Flash-Lite**. The user asked to start with the free model that makes most sense.

### Tech stack (decided)

| Part | Choice |
|---|---|
| App | Next.js, React, TypeScript, Tailwind CSS |
| Background work | A separate Node.js and TypeScript worker in the same repository |
| Data | PostgreSQL, running locally, with Drizzle |
| Validation | Zod, including for AI responses |
| AI | Gemini free tier, behind a small layer that allows switching providers |

- **Next.js** was chosen mainly because the user wants to learn it. Explain its concepts, such as server and client components and caching, when they first come up.
- **The worker** exists because course generation can take minutes and may pause until the next day. The app adds jobs to a PostgreSQL table, and the worker runs them.
- **Course logic** stays in plain TypeScript, independent of Next.js.
- **Drizzle** was chosen over Prisma (closer to SQL) and Kysely (schema, types and migrations in one place). The user has used Kysely before.
- **Color roles** from section 1 become Tailwind theme colors.

### Data model (decided)

| Table | What it stores |
|---|---|
| users | Name, interface language, light or dark mode |
| courses | Owner, subject, goal (optional), level, weekly time, learning style, course language, generation mode, status |
| tailored_answers | Subject-specific questions, options and answers, including existing knowledge |
| modules | Title, reason, order |
| lessons | Title, description, order, skip or go deeper, content, content status |
| sources | Videos and articles for each lesson: title, link, language |
| exercises | Question, type, correct answer |
| exercise_attempts | User, answer, result, date |
| lesson_progress | User, started, completed, feedback |
| syllabus_suggestions | Proposed change; pending, accepted or declined |
| projects | Brief, steps, self-check list, whether the user chose it |
| submissions, submission_items | The user's work, as any number of text and link items |
| generation_jobs | What to create, status, number of tries, when to try again |

**Database (built 2026-12-16):** PostgreSQL 18 in Docker (`compose.yaml`), on port 5433 because the user's own PostgreSQL 15 uses 5432. Drizzle 0.45 (stable), without its relational queries, which change in 1.0. Switching to a local PostgreSQL only needs a new `DATABASE_URL`.

- Tables exist for: users, courses, modules, lessons, exercises, sources, projects, lesson_progress, exercise_attempts. The others come with their features.
- `courses` holds only title, subject, goal and language for now. Level, time, learning style, generation mode and status come with course creation (step 4).
- **Migrations:** edit `src/db/schema.ts`, run `npm run db:generate -- --name what_changed`, read the SQL in `drizzle/`, commit both. `npm run dev` applies new ones. Never edit a merged migration; add a new one.
- JSONB for lesson blocks, exercise content and answers, because they differ by type. Zod checks them when read.
- No login yet: `src/db/current-user.ts` always returns one local user. Language and theme are saved on that user, no longer in cookies.
- `npm run db:seed` adds the sample courses (`src/db/samples/`). Browser tests use their own `genec_test` database and a production build on port 3100.
- **Progress (built and approved 2026-12-16):** a "Finish lesson" button completes a lesson, and it can be undone. The last answers are shown when returning to a lesson, and every attempt is saved. Opening a lesson marks it as started. The app suggests the unfinished lesson opened last, otherwise the first unfinished one. Each exercise type has its own answer check in `core/lessons/exercises.ts`, and the server checks answers again before saving.
- Course content is separate from personal activity. Attempts, progress and submissions record their own user, so courses could be shared later.
- Future features add tables, such as `evaluations` for grading, instead of changing existing ones.
- Progress counts are calculated, not stored.
- Answered exercises are never overwritten. A regenerated lesson gets new exercises.
- **Lesson content is structured blocks** stored as JSON and validated with Zod. Built so far: text, code, callout, steps.
- **New block types must not need a refactor (user's requirement).** A type is one schema in `src/core/lessons/blocks.ts` and one component in `src/components/lesson/block.tsx`; TypeScript fails until both exist. A saved block that can't be read shows a note instead of breaking the lesson. Changing the shape of an existing type needs a migration, so prefer new optional fields.
- Exercises stay separate from blocks, because attempts link to them, and follow the same pattern. Built so far: multiple choice.
- Text inside blocks supports only `code`, **bold** and paragraphs.
- **Deleting a course permanently deletes all its data**, after confirmation. There is no archive option for now. Built 2026-12-17: a "more" button on every card on Home opens the menu. The confirmation names the course and starts on "keep". Its look is waiting for the user's approval.

### Course generation

- One job per lesson. Each request writes the lesson and its exercises together. Finished lessons are saved immediately.
- Order for each module: source and video search, then lessons one by one, using the syllabus and short summaries of earlier lessons.
- The worker spaces requests, and retries temporary failures. After three failed tries, a lesson is marked as failed with a "try again" button.
- **Daily limit (decided):** a message explains that generation is paused because of the limit, with a disabled resume button. After the reset, the button becomes enabled and the user resumes generation. It does not resume automatically.
- Onboarding and syllabus requests come before background lessons, with part of the daily quota reserved for them.
- **Next module (decided):** in progressive mode, it starts generating when the learner opens the last lesson of the current module.
- **Sources (decided):** they must fit the subject, not be restricted to Wikipedia and YouTube. Examples from the user: official documentation and Stack Overflow for Python, relevant articles for the stock market.
- **Models (decided 2026-12-16, open to change):** Gemini 4 Hydrogen writes syllabuses and lessons, Flash-Lite handles small tasks such as planning searches (still to be tested), 3.8 Flash is the backup. The model for each task is a setting, never hardcoded in course logic.
- **Generation default (decided 2026-12-16, open to change):** module by module. Full generation stays available, with a message that it can take a few days.
- **Search language (decided):** English by default, whatever the course language. A second language is added only when the subject's best sources are likely to be in it, such as Israeli tax rules. Each source shows its language. For local facts, the country's official source wins.
- **Source search (decided, as long as it stays free):** AI plans which kinds of sources and trusted sites suit the subject, a free web search finds real pages, and AI picks from those results. AI never writes links itself. Candidate: Tavily, with 1,000 free credits a month, no credit card, and 1 credit per basic search ([credits](https://docs.tavily.com/documentation/api-credits), checked 2026-12-15). Check its terms on saving results at setup.

### Extensibility (decided, emphasized by the user)

The architecture must stay flexible and make new features easy to add. Examples the user gave: multiple users, profile pages and course-specific statistics pages. These are future possibilities, not MVP scope.

### Future learning assessment (decided: prepare for it, do not build it now)

Later, the app may introduce grades, and AI may evaluate answers and project submissions to assess understanding and progress. The final project could become part of this. The architecture must allow it without a rebuild. Proposed preparation, to agree during architecture:

- Save each quiz attempt with the question, the answer, the result and the date, not just "lesson completed".
- Keep evaluations separate from answers, so AI grading can be added later and can also assess past work.
- Keep completing a course separate from any future grade.

**Project submissions (decided):** they must stay flexible and support projects with multiple files and multiple file types in the future. One submission holds any number of items, and each item has a type. The MVP supports text and links only, with no file uploads.

### Proposed

- If syllabus quality falls short, move only that step to a stronger free Flash model.
- Keep the AI provider easy to swap, but do not integrate a second one yet. Groq, Mistral and OpenRouter advertise free tiers.
- Search YouTube per module rather than per lesson, to save quota.

### Not decided

None of the main technical choices. Decided 2026-12-16:

- **Structure:** one package. `src/app` (pages), `src/components`, `src/core` (course rules and Zod shapes, with no knowledge of Next.js, the database or Gemini), `src/ai`, `src/db`, `src/worker`, `src/i18n`, `messages/` (interface text), `tests/`. Folders are created only when needed.
- **Tools:** next-intl for interface languages, Playwright for browser tests, Vitest for logic tests (installed when `core` has logic). Node 24 through nvm, set in `.nvmrc`.
- **Language and theme** are saved preferences, not part of the URL. They are saved on the user in the database.
- **Next.js `cacheComponents` is off** to keep the app simple.

---

## 8. UX structure (decided)

**Decided:** the user wants to take part in choosing the actual visual design, not just approve the UX structure. Present visual alternatives and choose together.

The user confirmed that the way the screens fit together is clear.

```
Home -> Onboarding -> Building syllabus -> Syllabus review -> Course page <-> Lesson
                                                                   |
                                                             Final project

Home -> Continue learning -> Course page
```

| # | Screen | Purpose | Key elements |
|---|---|---|---|
| 1 | Home | Resume or start learning | Equal-size course cards, each with a continue button, and a new course field |
| 2 | Onboarding | Understand the learner | One question per step, progress indicator, back button, summary of every answer with in-place editing |
| 3 | Syllabus review | Shape and approve the path | Editable modules and lessons, reasons, generation mode, approve button |
| 4 | Course page | See the whole path | Modules, progress, ready or not written yet, next lesson |
| 5 | Lesson | Learn | Explanation, video, exercise or quiz, sources, quick feedback, next lesson |
| 6 | Final project | Apply the knowledge | Brief, steps, self-check list, mark as complete |
| 7 | Settings (popover) | Preferences | Interface language, light or dark mode |

- Waiting, errors and reached limits are states within screens. If the daily limit is reached, the course page says what is ready and when generation can continue.
- On first use, Home asks "What do you want to learn?" Typing a subject starts onboarding.

---

## 9. External service findings

Checked on 2026-12-15. These change often, so recheck them at setup.

### Gemini API

- Several Flash and Flash-Lite models, including Gemini 3.5 Flash-Lite, have free input and output. ([pricing](https://aistudio.google.com/docs/pricing))
- **Daily limits are not confirmed.** Recent third-party reports say about 5 requests/minute and 20/day on Flash, and 15/minute and 500/day on Flash-Lite. Other sources disagree. ([source](https://www.aifreeapi.com/en/posts/google-gemini-api-free-tier))
- Limits apply per project, not per API key, so all users share them. Daily limits reset at midnight Pacific time. ([rate limits](https://aistudio.google.com/docs/rate-limits))
- Rough estimate: a 24-lesson course needs about 30 requests. That exceeds the reported daily Flash limit, while Flash-Lite could handle about 15 courses a day.
- Google Search grounding is free only on Gemini 2.5 Flash-Lite, up to 500/day. Its terms restrict caching and modifying results, making it a poor fit for saved courses.

### Gemini free-tier terms ([terms](https://aistudio.google.com/docs/terms))

- Google may use submitted content to improve its products, and human reviewers may read it. Do not submit sensitive, confidential or personal information.
- Users must be 18 or older.
- Apps made available to users in the EEA, UK or Switzerland must use the paid tier. The user confirmed these regions are not targeted.

### YouTube Data API ([quota](https://developers.google.com/youtube/v3/determine_quota_cost))

- 100 searches per day, in a separate bucket
- 10,000 units per day for most other calls; looking up video details costs 1 unit per call

### To do at setup

- Create a free API key in Google AI Studio. The Gemini app account and the API are separate, but the same Google account works for both. The user has not used the API before and wants to be guided through this.
- Check the real limits on the [AI Studio rate limit page](https://aistudio.google.com/rate-limit).
- Israel is on Google's list of available regions (checked 2026-12-15).
- Never paste API keys into the chat or commit them to git.

---

## 10. Risks and early quality test

**Main risks**

1. **Content quality:** courses must be accurate, well sequenced and better than asking a chatbot directly. This is the biggest risk.
2. **Hebrew:** generated writing may be weaker, and niche topics have fewer good videos and sources.
3. **Free-tier limits:** they may be lower than reported or change without notice.
4. **Videos:** finding relevant, good and still available ones is difficult.

**Plan:** before building much UI, test syllabus and lesson generation on three subjects, in **both Hebrew and English**:

| Subject | What it tests |
|---|---|
| Python | Hands-on practice and exercises with checkable answers |
| Intro to architecture | Visual, conceptual material with few "correct" answers |
| Stock market | Accuracy, current information and the line between education and financial advice |

### Round 1 results (2026-12-15, Gemini 3.5 Flash-Lite, six courses)

- **Good:** logical syllabuses, specific lesson titles, clear explanations, valid structure and real links in all six.
- **Hebrew is not good enough:** invented or misspelled words, a stray Arabic letter, and third-person phrasing ("הלומד").
- **Lessons are too short:** 214-394 words, although 600-900 were requested.
- **Weak sources:** little-known or low-quality sites were chosen, and official Python documentation was missing.
- **Easy exercises:** wrong options are often obviously wrong.
- **Stock market:** language too close to personal advice, despite the instructions. The English course assumed US accounts, because onboarding never asks for a country.
- **Reliability:** Gemini was often overloaded (error 503), so the real app needs patient retries. The daily limit was not reached with about 40 requests.

### Round 2 results (2026-12-15, three free models, three Hebrew courses each, improved prompts)

| | 3.5 Flash-Lite | 3.8 Flash | 4 Hydrogen |
|---|---|---|---|
| Lesson length (700-900 words requested) | 430-583 | 576-650 | 670-754 |
| Hebrew | still has invented and misspelled words, letters from other alphabets | good, occasional slips | best, small style slips |
| Exercises | mostly recall, some absurd options | mixed | apply the idea, believable wrong options |
| Overloaded (503) | 11 of 17 requests | 4 of 10 | 6 of 12 |

- **Prompts fixed for all models:** "you" instead of "the learner", local Israeli content, and a "not personal advice" note in all three finance lessons.
- **Still weak: sources.** Trusted sites first helped (docs.python.org, ArchDaily, TASE), but results included Python 3.0 documentation, a 2007 article and an irrelevant court ruling.
- **Accuracy:** 3.8 Flash and Flash-Lite each made a factual or wording error. Facts in finance lessons were not checked against official sources.
- **No model reached a daily limit**, but each only completed 6 successful requests, so a full course (about 30) is untested.

### Round 3: sources (2026-12-15 to 2026-12-16)

- **What changed:** English-first search, filtering in code (duplicates, old versions, old articles on changing topics, downloads, paywalls, blocked sites), and every source must include an exact quote that the code verifies.
- **Result:** architecture and investing got clearly better sources (Britannica, Morningstar, Vanguard). Python first got worse because a date limit removed good long-lived guides. After limiting dates to topics whose facts change, the search finds the official Python tutorial, Stanford and Carnegie Mellon.
- **Second language works:** an Israeli tax lesson searched in English and Hebrew and found gov.il, Kol Zchut and PwC. Official forms can be hard to read, so the lesson still has to choose well.
- **Confirmed limit: Gemini 4 Hydrogen allows 20 free requests a day.** Requests that fail because of overload appear to count too: we were blocked after about 12 successful ones. Each model has its own limit.

---

## 11. Decision history

| Topic | Decision | Reason or alternative |
|---|---|---|
| Audience | Any level, any subject | Claude suggested focusing on beginners; the user rejected it |
| Onboarding | Structured hybrid | A fixed form is generic; an open chat is unfocused |
| Lessons | AI core plus external resources | Curated-only depends on what exists; AI-only loses excellent human-made material |
| Syllabus | User reviews and approves before generation | Personalized without making the user design it |
| Generation | User chooses progressive or full | Claude suggested progressive only; the user wanted both |
| AI provider | Gemini free tier | No-cost constraint |
| Research | Gemini knowledge, Wikipedia and YouTube | Free and can be saved, unlike search grounding |
| Users | Single user now, multi-user-ready data | Simple start without blocking the long-term vision |
| Interface | Hebrew default, English option | User preference |
| Video language | English videos allowed in any course | Fewer good videos in some languages |
| Lesson access | No locking | Locking frustrates people who know parts of the subject |
