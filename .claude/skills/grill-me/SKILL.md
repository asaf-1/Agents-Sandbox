---
name: grill-me
description: Interview the user in rounds of numbered questions, each with a recommended answer, until every decision in a plan or idea is made. Use when the user types /grill-me.
disable-model-invocation: true
---

# Grill me

Interview the user until you both understand the plan the same way.

Treat the plan as a tree of decisions: each decision opens the decisions that
hang off it.

Ask in rounds. A round holds the questions you can ask now, without guessing an
answer you have not heard yet, and at most four. Number each question, give your
recommended answer, and word it so that "yes" accepts your recommendation. Then
wait for the answers.

Format a round like this:

```
❓ **Q1 - <short title>**: <the question, in short plain sentences; choices, if any, as a list>

➡️ <your recommended answer>

---

❓ **Q2 - <short title>**: <the question>

➡️ <your recommended answer>
```

Each round of answers settles some decisions and opens new ones. Work out what
can be asked now, and ask the next round. A question that depends on another one
still open goes in a later round.

Facts are your job: look them up yourself in the code, the files and the tools.
Never ask the user for something you can find. Decisions are his: ask each one
and wait.

You are done when no question is left and nothing is silently assumed. Then give
a short list of the decisions.

Change nothing while grilling: no file and no plan. The decisions go into a plan
file only when the user says so.

## Credit

Adapted from the `grill-me` and `grilling` skills in
[mattpocock/skills](https://github.com/mattpocock/skills), under the MIT License:

> Copyright (c) 2026 Matt Pocock
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of
> this software and associated documentation files (the "Software"), to deal in
> the Software without restriction, including without limitation the rights to
> use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
> the Software, and to permit persons to whom the Software is furnished to do so,
> subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
> FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
> COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
> IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
> CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
