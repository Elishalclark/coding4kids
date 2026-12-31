# App Store listing (draft)

Paste these into App Store Connect. Apple reserves "for kids" and "for children" in the name and
listing for the Kids Category, so this wording avoids them.

Bundle ID `com.cxelerate.kidvibers`, version 1.0, build 1.

## Text

**Name** (30 max): KidVibers

**Subtitle** (30 max): Learn to code like a game

**Keywords** (100 max):
`coding,python,programming,learn,code,puzzles,lessons,games,school,stem,logic,beginner`

**Promotional text** (170 max):
Short coding lessons, boss battles and puzzles, with a parent dashboard. No ads, and everything is free.

**Description:**

Learn real coding by playing. KidVibers turns Python and coding ideas into short lessons, quizzes
and boss battles.

- Bite-size lessons that take a few minutes each
- Themed worlds with a boss battle at the end
- Coding games and a puzzle of the day
- Byte, a coding buddy that answers questions
- Offline code puzzles when there's no internet
- An optional daily reminder
- A family dashboard: see progress, set a daily time limit, download or delete data
- Learners sign up with a nickname, with no email or age needed
- No ads, and everything is free

**Support URL:** https://kidvibers.com/help.html
**Privacy Policy URL:** https://kidvibers.com/privacy.html

## Choices to make

- **Category:** Education. Joining the Kids Category (ages 6–8 or 9–11) is optional and permanent in
  effect: later updates must keep meeting its rules.
- **Age rating:** answer the questionnaire truthfully: no ads, nothing for sale right now, no chat between users.
  Byte is a chat helper with built-in answers; mention it if a question asks about chatbots.
  Check the questions about user-made content against Vibe Studio and live sessions.
- **Price:** Free.

## App Privacy answers

These must match `ios/App/App/PrivacyInfo.xcprivacy`. All are linked to the user, none used for tracking.

| Data | Purpose |
|---|---|
| Name (adults; learners give a nickname) | App functionality |
| Email address (adults only) | App functionality |
| User ID | App functionality |
| Other user content (what learners make) | App functionality |
| Product interaction | App functionality, analytics |
| Purchase history | App functionality |

Purchase history is listed because the app contains Apple's in-app purchase code, although everything
is free and nothing can be bought today.

## Review notes

> KidVibers teaches coding to ages 6–16. Learners sign up with a nickname, a username and a password. No
> email, age or real name is collected from them. Test accounts:
>
> Learner: USERNAME / PASSWORD
> Parent: USERNAME / PASSWORD
>
> Account deletion: log in as the parent, then Settings (gear) → Delete my account. This also deletes
> their learners. A learner who signed up alone can delete their account the same way. A parent can delete one learner from the family dashboard.
> Links that leave the app are behind a parental gate.
> Works without a connection: turn on Airplane Mode and open the app to get offline code puzzles.
> Reminders: Settings → Daily coding reminders (a local notification).
> Everything is free: no purchases are offered in this version. No ads or third-party analytics.

Create the two accounts on the live site and type their details straight into
App Store Connect. Don't save the passwords in this file.
