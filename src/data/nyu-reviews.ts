import type { Review } from '../domain/types'

// All invented, for demonstration. A header names the instructor, then the course and term. Each line below it is one review:
//   overall difficulty again clarity organization fairness hours | tags | text       ('-' when the student skipped it)
const DEMO = `
@ halvo
ECON-UX 1, Fall 2024
5 3 y 5 5 4 5 | Clear lectures, Well organized | She puts the question of the day on the board and actually answers it by the end.
4 2 y 5 5 4 4 | Clear lectures, Lectures recorded |
ECON-UX 1, Fall 2025
5 3 y 5 5 5 6 | Clear lectures, Fair grading, Well organized | Every problem set looked like the exam. No surprises, just work.
5 2 y 5 4 5 4 | Clear lectures, Engaging | I came in scared of graphs and left explaining inflation to my parents.
4 3 y 4 5 4 - | Well organized, Lectures recorded |
3 3 n 4 5 3 6 | Well organized, Attendance matters | Very structured, maybe too much. The recitation points got tedious.
ECON-UX 1, Spring 2026
5 3 y 5 5 4 5 | Clear lectures, Lectures recorded |
4 3 y 5 5 4 5 | Clear lectures, Fair grading | Recordings go up the same night, which saved me during midterms.
ECON-UX 1, Fall 2026
5 2 y 5 5 5 4 | Clear lectures, Well organized |
4 3 y 4 4 4 6 | Well organized |
ECON-UX 12, Spring 2025
4 4 y 5 5 4 7 | Clear lectures, Tough exams | The models pile up fast but she keeps one running summary sheet for all of them.
ECON-UX 12, Spring 2026
4 4 y 4 5 4 8 | Well organized, Tough exams |
5 4 y 5 5 4 7 | Clear lectures, Helpful feedback | The policy memo came back with a full page of comments. Best feedback I got all year.
@ oyela
ECON-UX 2, Fall 2024
4 4 y 4 3 4 7 | Engaging, Fast paced | Runs a live auction on day two. You will remember it.
5 4 y 4 3 4 6 | Engaging, Clear lectures |
ECON-UX 2, Fall 2025
4 4 y 4 3 3 8 | Engaging, Tough exams | Great energy. The exams ask you to think one step past the homework.
3 5 n 3 2 3 9 | Fast paced, Tough exams | Fun to watch, hard to take notes from. I needed the textbook to fill the gaps.
5 3 y 5 4 4 6 | Engaging |
ECON-UX 10, Spring 2025
4 5 y 4 3 4 9 | Engaging, Tough exams |
3 5 n 3 3 3 10 | Fast paced, Tough exams | Game theory in the last two weeks went by in a blur.
ECON-UX 10, Spring 2026
5 4 y 5 3 4 8 | Engaging, Helpful feedback | Office hours are basically a second lecture and worth planning around.
4 4 y 4 3 4 8 | Engaging |
4 5 y 4 3 4 9 | Tough exams, Fair grading | Hard midterm, but the grading rewarded setup even when my algebra broke.
ECON-UX 10, Fall 2026
4 4 y 4 4 4 - | Engaging, Fast paced |
2 5 n 2 2 3 11 | Hard to follow, Fast paced | He skips steps that feel obvious to him. Recitation did the real teaching for me.
@ zelen
ECON-UX 18, Fall 2024
4 5 y 4 5 5 9 | Fair grading, Tough exams | Demanding and completely consistent. The rubric is the rubric.
3 5 n 3 4 4 10 | Tough exams, Fast paced |
ECON-UX 18, Fall 2025
4 4 y 4 5 5 8 | Fair grading, Well organized | You always know what a problem is worth and why you lost a point.
5 4 y 4 5 5 8 | Well organized, Fair grading |
2 5 n 2 4 3 12 | Tough exams, Hard to follow | Notation heavy from week one. I wish there had been more worked examples.
ECON-UX 18, Fall 2026
4 5 y 4 5 5 9 | Tough exams, Fair grading |
3 4 y 3 5 4 9 | Well organized |
ECON-UX 266, Spring 2025
5 5 y 4 5 5 11 | Helpful feedback, Fair grading | My paper went through three rounds with her comments and it shows.
4 5 y 4 5 4 12 | Tough exams, Well organized |
ECON-UX 266, Spring 2026
5 4 y 5 5 5 10 | Helpful feedback, Well organized | The labs are where it clicks. Do not leave the write-up to the night before.
4 5 y - 4 5 11 | Fair grading |
STAT-UX 103, Spring 2025
3 4 n 3 4 4 8 | Fast paced, Fair grading | Solid but more theory than the business examples I expected.
@ achar
ECON-UX 238, Spring 2025
4 3 y 4 4 4 5 | Engaging, Heavy reading | Good discussions once people do the reading, and he notices if they have not.
ECON-UX 238, Spring 2026
5 3 y 4 4 5 5 | Engaging, Helpful feedback |
4 3 y 4 4 4 6 | Heavy reading, Engaging | The tariff case turned into the best class debate I have been part of.
ECON-UX 224, Fall 2025
4 3 y 4 3 4 7 | Heavy reading |
5 3 y 5 4 5 6 | Helpful feedback, Engaging | Comments on my research brief were specific enough to act on.
ECON-UX 230, Fall 2026
3 3 y 4 2 4 6 | Heavy reading | First time running the course and it showed. Deadlines moved twice, ideas were great.
@ bramm
ECON-UX 1, Summer 2025
3 2 y 3 3 4 3 | Fair grading | A calm summer version. She stops as soon as a face looks confused.
ECON-UX 1, Fall 2026
4 2 y 4 3 5 3 | Fair grading, Helpful feedback |
3 2 n 3 2 4 3 | Fair grading | Kind and patient, but we ran out of time for the last unit.
ECON-UX 2, Spring 2026
4 2 y 4 3 5 4 | Fair grading, Helpful feedback | She answers emails with a worked example instead of one line.
3 2 y 3 2 4 - | Fair grading |
ECON-UX 252, Spring 2026
5 3 y 4 4 5 5 | Engaging, Fair grading | She worked at a bank before teaching and the panic stories are gripping.
4 3 y 4 3 4 5 | Engaging |
@ delma
FINC-UX 2, Fall 2024
5 5 y 5 5 4 9 | Clear lectures, Tough exams | Hard class, brilliant teacher. Both things are true.
4 5 y 5 5 3 10 | Tough exams, Well organized |
FINC-UX 2, Fall 2025
5 5 y 5 5 4 9 | Clear lectures, Well organized | Discounting finally made sense after her subway pass example.
4 4 y 5 5 4 8 | Clear lectures, Fast paced |
3 5 n 4 5 2 10 | Tough exams | Lectures are excellent. The curve is not gentle and she says so up front.
FINC-UX 2, Spring 2026
5 4 y 5 5 4 8 | Clear lectures, Well organized |
5 5 y 5 5 4 10 | Clear lectures, Tough exams | Do every practice exam. Then do them again.
FINC-UX 2, Fall 2026
4 5 y 5 4 3 9 | Fast paced, Tough exams |
4 4 y 5 5 4 - | Clear lectures |
FINC-UX 207, Spring 2025
5 4 y 5 5 4 9 | Engaging, Group work | Cold calls are nerve-racking for two weeks, then you start looking forward to them.
FINC-UX 207, Spring 2026
4 4 y 5 5 4 8 | Group work, Attendance matters |
3 4 n 4 4 3 11 | Group work, Tough exams | Your team makes or breaks the case grade. I would have liked some solo work.
@ nakag
FINC-UX 220, Spring 2025
4 4 y 3 3 4 8 | Group work, Engaging | The fund project is a great thing to talk about in interviews.
3 4 y 3 2 4 8 | Group work |
FINC-UX 220, Spring 2026
4 4 y 4 3 4 7 | Group work, Engaging |
5 3 y 4 4 5 7 | Engaging, Helpful feedback | Our fund lost money and we still did well, because he grades the reasoning.
FINC-UX 245, Fall 2025
5 3 y 4 4 5 4 | Engaging, Heavy reading | One study a week, pulled apart properly. My favorite evening of the week.
4 2 y 4 3 4 4 | Engaging |
FINC-UX 245, Fall 2026
4 3 y 4 3 4 5 | Heavy reading, Engaging |
FINC-UX 249, January 2026
3 3 n 3 2 4 6 | Fast paced | Useful skill, rushed schedule. Come in already comfortable with spreadsheets.
@ mirza
FINC-UX 2, Fall 2026
4 3 y 4 3 4 7 | Engaging, Fair grading | Fewer practice problems than the other section but he connects it all to real deals.
3 4 y 3 3 4 7 | Fair grading |
FINC-UX 268, Spring 2026
5 2 y 4 4 5 4 | Engaging, Helpful feedback | We priced flood insurance for an actual pier. Surprisingly fun.
4 2 y 4 3 - 3 | Engaging |
@ pembe
ACCT-UX 1, Fall 2024
3 4 y 4 5 4 7 | Well organized, Attendance matters |
ACCT-UX 1, Fall 2025
4 4 y 4 5 4 7 | Well organized, Fair grading | Eight in the morning is a lot, but every class follows the same clear plan.
3 4 n 3 5 4 8 | Well organized, Attendance matters | Reads closely from the slides. The slides are very good, to be fair.
4 3 y 4 5 5 6 | Fair grading |
ACCT-UX 1, Spring 2026
4 3 y 4 5 5 6 | Well organized, Fair grading |
2 4 n 3 4 3 9 | Attendance matters | Attendance is graded and it stung when I was sick, although he did excuse one.
ACCT-UX 1, Fall 2026
4 4 y 4 5 4 - | Well organized | The company analysis was the first time a balance sheet felt like a story.
3 3 y 4 5 4 6 | Well organized, Lectures recorded |
@ soria
MGMT-UX 1, Spring 2025
4 2 y 4 3 4 4 | Group work, Engaging |
MGMT-UX 1, Spring 2026
5 2 y 4 4 5 3 | Engaging, Group work | She learned about ninety names by week three and used them.
4 2 y 4 3 4 4 | Group work |
MGMT-UX 1, Fall 2026
3 2 n 3 3 4 5 | Group work, Attendance matters | Warm and lively, but a lot of the grade rides on one team all term.
MKTG-UX 1, Fall 2025
4 2 y 4 3 4 4 | Engaging, Group work |
MGMT-UX 215, January 2026
5 2 y 5 4 5 3 | Engaging, Helpful feedback | I negotiated my actual rent two weeks later. It worked a little.
5 3 y 5 4 4 3 | Engaging, Attendance matters |
@ ferro
MKTG-UX 1, Fall 2026
4 3 y 4 4 4 5 | Clear lectures, Helpful feedback |
MKTG-UX 205, Fall 2025
5 3 y 4 5 5 6 | Helpful feedback, Well organized | We watched people choose cereal for an hour and it changed how I see shops.
MKTG-UX 230, Spring 2026
4 4 y 4 5 4 7 | Well organized, Fast paced | More statistics than the title suggests. Good surprise for me, maybe not for everyone.
3 4 n 3 4 4 8 | Fast paced |
@ nwosu
STAT-UX 103, Fall 2025
5 3 y 5 4 5 6 | Clear lectures, Helpful feedback | Explains things three different ways and never makes you feel slow.
STAT-UX 103, Fall 2026
4 3 y 5 4 4 6 | Clear lectures, Fair grading |
PSYC-UX 10, Spring 2026
5 2 y 5 5 5 5 | Clear lectures, Helpful feedback |
@ wexle
MATH-UX 121, Fall 2024
2 5 n 2 3 3 11 | Hard to follow, Tough exams | Knows the material deeply. Following the board at that speed was another matter.
3 5 n 2 3 4 10 | Fast paced, Tough exams |
4 4 y 3 4 4 9 | Fair grading | If you read ahead the lectures are beautiful. If not, good luck.
MATH-UX 121, Fall 2025
3 5 n 2 3 4 11 | Hard to follow, Fast paced | Great in office hours, hard to follow in a room of two hundred.
2 5 n 2 3 3 12 | Hard to follow, Tough exams |
3 4 y 3 3 4 9 | Fast paced |
MATH-UX 121, Fall 2026
3 5 n 2 4 4 10 | Tough exams, Fast paced |
4 4 y 3 4 4 8 | Fair grading, Lectures recorded | He started recording this year and being able to pause changes everything.
MATH-UX 122, Spring 2025
4 5 y 3 4 4 10 | Tough exams, Fair grading | Better with a room that already likes math. The series unit was superb.
3 5 n 2 3 4 12 | Fast paced, Tough exams |
MATH-UX 122, Spring 2026
5 4 y 4 4 4 10 | Fair grading, Engaging |
3 5 y 3 3 4 11 | Fast paced | Slower than his calculus one, thankfully. Still bring your own examples.
@ dubre
MATH-UX 121, Spring 2026
4 4 y 5 4 4 8 | Clear lectures, Helpful feedback | Same common exam as everyone, but he works a full example for each idea.
MATH-UX 121, Fall 2026
5 4 y 5 4 4 8 | Clear lectures |
4 5 y 4 4 - 9 | Clear lectures, Tough exams |
@ adeba
CSCI-UX 2, Spring 2025
5 3 y 5 4 5 7 | Engaging, Clear lectures | Codes live, makes mistakes on purpose and asks us to find them.
5 3 y 5 4 4 8 | Engaging |
CSCI-UX 2, Fall 2025
5 3 y 5 5 5 7 | Clear lectures, Engaging | I had never written a line of code. I now have a working game about pigeons.
4 4 y 5 4 4 9 | Engaging, Fast paced |
5 3 y 5 4 5 7 | Clear lectures, Helpful feedback |
4 3 y 4 4 5 6 | Fair grading, Lectures recorded | The online section holds up well as long as you keep to a schedule.
CSCI-UX 2, Fall 2026
5 3 y 5 5 5 7 | Clear lectures, Engaging |
3 4 n 4 4 4 10 | Fast paced | Everyone loves this class. I struggled after loops and the pace did not wait.
CSCI-UX 101, Spring 2026
5 5 y 5 4 4 12 | Engaging, Tough exams | The assignments are long and she is upfront about it. Start early, seriously.
4 5 y 5 4 4 13 | Clear lectures, Fast paced |
5 4 y 5 4 5 11 | Engaging, Helpful feedback | Draws every tree by hand and somehow recursion becomes obvious.
4 5 y 4 4 4 12 | Tough exams |
@ hirak
CSCI-UX 2, Spring 2026
3 3 y 3 2 4 7 | Fair grading | Friendly and knows the industry side. Assignment instructions needed a second read.
4 3 y 3 3 4 7 | Engaging |
CSCI-UX 230, Fall 2026
4 3 y 4 3 4 7 | Engaging, Group work | We mapped noise complaints by block. Mine is not a quiet block.
@ trevi
EXPO-UX 5, Fall 2025
4 4 y 4 4 3 7 | Helpful feedback, Heavy reading | Margins full of questions. My second draft was a different essay.
5 3 y 4 4 4 6 | Helpful feedback |
3 4 n 4 4 2 8 | Heavy reading, Attendance matters | Useful comments, but I never quite learned what an A essay looked like to her.
EXPO-UX 5, Spring 2026
4 4 y 4 4 3 7 | Helpful feedback, Attendance matters |
5 4 y 5 4 4 7 | Helpful feedback, Engaging | The one-on-one conferences are worth the whole course.
EXPO-UX 5, Fall 2026
4 4 y 4 4 3 7 | Helpful feedback |
3 4 y 4 4 2 - | Heavy reading |
CRWR-UX 220, Spring 2025
5 3 y 5 4 4 6 | Engaging, Helpful feedback | Sent us out to interview strangers in the rain. I would do it again.
@ castl
CRWR-UX 100, Fall 2025
5 2 y 4 4 5 5 | Engaging, Helpful feedback | Nobody expects you to be a writer already. That made it easier to try.
4 2 y 4 3 5 4 | Engaging |
CRWR-UX 210, Spring 2026
5 3 y 5 4 5 7 | Helpful feedback, Attendance matters | Runs a workshop where criticism is honest and nobody gets flattened.
5 3 y 4 4 5 6 | Helpful feedback |
EXPO-UX 5, Fall 2026
4 3 y 4 3 4 6 | Helpful feedback, Engaging |
@ okafo
CORE-UX 20, Fall 2025
4 3 y 4 3 4 4 | Engaging, Heavy reading | A full year with the same fifteen people turned out to be the best part.
5 3 y 5 4 4 4 | Engaging |
CORE-UX 51, Spring 2026
4 3 y 4 3 4 5 | Heavy reading, Engaging | Brings in cloth, music and maps. The reading load is real, plan for it.
3 3 y 3 3 4 7 | Heavy reading |
CORE-UX 62, January 2026
5 3 y 4 4 5 6 | Engaging, Fast paced | A whole empire a day for three weeks. Intense in a good way.
@ lysan
BIOL-UX 11, Spring 2025
4 3 y 4 5 4 6 | Well organized, Lectures recorded |
3 4 n 3 5 3 8 | Tough exams, Well organized | Exams go into more detail than a course for non-majors needs.
BIOL-UX 11, Spring 2026
4 3 y 4 5 4 6 | Well organized | The lab manual is so clear that I kept it.
CORE-UX 24, Fall 2025
4 2 y 4 5 5 5 | Well organized, Group work | We built a tiny wind turbine and ours powered a bulb for nine seconds.
4 2 y 4 5 4 4 | Well organized, Fair grading |
@ quill
PSYC-UX 1, Fall 2024
5 2 y 5 4 5 4 | Engaging, Clear lectures | Turns the whole hall into an experiment and lets you guess the result.
5 2 y 5 5 4 4 | Engaging, Lectures recorded |
4 3 y 4 4 4 5 | Engaging |
PSYC-UX 1, Fall 2025
5 2 y 5 4 5 4 | Engaging, Clear lectures | Went for the core credit, stayed for the memory unit.
4 3 y 5 4 4 5 | Clear lectures, Lectures recorded |
5 2 y 5 5 5 4 | Engaging, Fair grading |
3 3 n 4 4 3 6 | Tough exams | Lovely lectures, but the multiple choice questions were sneakier than I expected.
PSYC-UX 1, Fall 2026
5 2 y 5 4 5 4 | Clear lectures, Engaging |
4 2 y 5 4 4 - | Engaging | Recitation varies a lot by leader. The lectures never dipped.
PSYC-UX 125, Spring 2026
5 3 y 5 4 5 6 | Engaging, Helpful feedback | I counted who holds doors for an afternoon and got a real paper out of it.
4 3 y 5 4 4 5 | Engaging, Fair grading |
PSYC-UX 232, Spring 2025
5 3 y 5 5 5 6 | Engaging, Heavy reading |
@ renso
PSYC-UX 1, Spring 2026
3 3 y 3 4 4 5 | Well organized | Quiet style and careful with evidence. Sit near the front.
4 3 y 4 4 5 5 | Fair grading, Well organized |
PSYC-UX 110, Fall 2025
4 4 y 4 5 5 7 | Well organized, Fair grading | The class is built like one long argument, and it pays off in the last week.
BIOL-UX 25, Spring 2026
4 3 y 4 4 4 6 | Well organized, Heavy reading |
3 4 n 3 4 4 7 | Hard to follow, Heavy reading | The case studies were great. The chemistry week lost half the room.
@ ibane
SPAN-UX 1, Fall 2025
5 3 y 5 4 5 5 | Engaging, Attendance matters | Four mornings a week and I never wanted to skip. We sang.
4 3 y 4 4 4 6 | Attendance matters |
SPAN-UX 2, Spring 2026
4 3 y 4 4 5 5 | Engaging, Helpful feedback | I interviewed my barber for the project and now I have a regular chair.
`

const MONTH: Record<string, string> = { January: '01', Spring: '05', Summer: '08', Fall: '12' }

let [instructor, course, term] = ['', '', '']
export const reviews: Review[] = DEMO.split('\n').filter(Boolean).flatMap((line, i): Review[] => {
  if (line.startsWith('@ ')) {
    instructor = line.slice(2)
    return []
  }
  if (!line.includes('|')) {
    ;[course, term] = line.split(', ')
    return []
  }
  const [scores, tags, text] = line.split('|').map((s) => s.trim())
  const [overall, difficulty, again, ...rest] = scores.split(' ')
  const [clarity, organization, fairness, hours] = rest.map((v) => (v === '-' ? undefined : Number(v)))
  const [season, year] = term.split(' ')
  return [{
    id: `nyu-demo-${i}`, instructor, course, term, overall: Number(overall), difficulty: Number(difficulty), again: again === 'y',
    clarity, organization, fairness, hours, tags: tags.split(', '), ...(text && { text }),
    date: `${year}-${MONTH[season]}-${String(10 + (i % 5)).padStart(2, '0')}`, source: 'demo',
  }]
})
