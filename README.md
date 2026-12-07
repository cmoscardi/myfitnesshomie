# myfitnesshomie

A food diary you talk to.
Tell Claude what you ate. Claude finds it in a food database and writes down the calories for you.

## What you need

- [Claude Code](https://claude.com/claude-code)
- [Node.js](https://nodejs.org)
- About 4 GB of free disk space

## Set it up (one time)

1. Clone this repo.
2. Open a terminal in this folder.
3. Run this command:

   ```
   make install
   ```

   It asks for your weight. Then it downloads the food database (a few GB).

4. Start Claude Code in this folder:

   ```
   claude
   ```

## Use it

Tell Claude what you ate. Write it the way you would say it.

> I had 2 eggs and a slice of toast for breakfast.

> Last night I ate a chicken burrito.

Tell Claude about exercise. Give the calories from your watch or app.

> I ran for 30 minutes. My watch says 310 calories.

Ask for your totals:

> How am I doing today?

If Claude gets something wrong, tell it. Claude fixes it.

## See your diary

Run this command:

```
make runUI
```

Open http://localhost:5180 in your web browser.

## Where your diary is

- `by_day/` has one file for each day.
- `profile.md` has your weight.
- `recipes/` has your saved recipes.
