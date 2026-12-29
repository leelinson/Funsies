import type { Review } from '../domain/types'

/**
 * Invented demo reviews. Nobody wrote these. An instructor and course line comes first, then one line per review:
 *   overall difficulty again | clarity organization fairness hours | tags | text
 * A dash is an answer the reviewer left out. Again is y or n.
 */
const lines = `
varga ECX101H1 Fall 2024
5 3 y | 5 5 4 5 | Clear lectures, Well organized | Draws every graph from scratch, so you see where each line comes from. The best first economics course I could have asked for.
4 3 y | 5 4 4 5 | Clear lectures, Lectures recorded |
4 4 y | 4 5 3 6 | Well organized, Tough exams | Lectures are easy to follow, then the midterm is a step up. Do the old problem sets twice.
varga ECX101H1 Fall 2025
5 3 y | 5 5 5 4 | Clear lectures, Engaging | Explains elasticity with coffee prices and somehow it stuck.
5 2 y | 5 5 - - | Clear lectures |
4 3 y | 4 5 4 5 | Well organized, Lectures recorded | Slides go up the night before and match the lecture exactly. That alone saved my term.
3 4 n | 4 4 2 7 | Tough exams | Teaching is great but the final had a question style we had never seen.
5 3 y | 5 4 4 5 | Clear lectures, Helpful feedback |
varga ECX101H1 Winter 2026
4 3 y | 5 5 4 4 | Well organized |
5 3 y | 5 5 4 6 | Clear lectures, Fair grading | Office hours are packed for a reason. Bring a specific question and you leave with an answer.
varga ECX200Y1 Fall 2024
4 5 y | 4 5 4 9 | Clear lectures, Tough exams | A hard course taught well. The jump from first year is real, so start problem sets the day they open.
4 5 y | 5 4 3 10 | Tough exams, Fast paced |
varga ECX331H1 Winter 2026
5 2 y | 5 5 5 3 | Engaging, Clear lectures | We ran a fake auction in week two and I overpaid for a mug. Learned more from that than from the reading.
varga ECX101H1 Fall 2026
4 3 y | 4 5 4 5 | Clear lectures |
birch ECX102H1 Winter 2025
3 3 n | 2 4 4 4 | Hard to follow, Fair grading | Knows everything about central banks, but the lecture wanders. The textbook filled the gaps for me.
4 3 y | 3 4 5 4 | Fair grading, Engaging | Great stories from policy work. Take notes on the models, not the stories.
2 4 n | 2 2 4 6 | Hard to follow |
3 3 y | 3 3 5 5 | Fair grading |
birch ECX102H1 Winter 2026
4 2 y | 3 3 5 3 | Engaging, Fair grading | Grading is generous if you show your reasoning.
3 3 n | 2 3 4 5 | Hard to follow, Lectures recorded | I needed the recordings at half speed. The tutorials are where it clicked.
4 3 y | - - - 4 | Engaging |
birch ECX202H1 Fall 2025
3 4 n | 2 3 4 7 | Hard to follow, Heavy reading |
4 4 y | 4 3 5 6 | Fair grading, Helpful feedback | The policy memo came back with a full page of comments. Best writing feedback I have had in an economics course.
5 3 y | 4 4 5 6 | Engaging, Helpful feedback | If you follow the news, this is the most fun you can have with an interest rate.
birch ECX202H1 Fall 2026
3 4 y | 2 3 5 6 | Hard to follow, Fair grading |
4 4 y | 3 3 4 7 | Engaging | Goes off topic, but the exam only covers what is on the review sheet.
2 4 n | 1 3 3 8 | Hard to follow, Fast paced | Three models in one lecture with different letters for the same thing. I got lost early.
imran ECX320H1 Winter 2025
5 2 y | 5 4 5 4 | Engaging, Fair grading | We argued about parking for an hour and it was the best class of my week.
5 3 y | 5 5 5 5 | Engaging, Helpful feedback |
4 3 y | 4 4 4 5 | Attendance matters, Engaging | Participation counts, so skipping is not an option. The discussions make it worth the trip.
imran ECX320H1 Winter 2026
5 3 y | 5 5 4 4 | Helpful feedback, Engaging | You pick a neighbourhood and write about it all term. I now have strong opinions about zoning.
4 2 y | 4 4 5 3 | Fair grading |
5 3 y | 4 5 5 5 | Helpful feedback, Well organized |
3 3 n | 4 4 3 6 | Attendance matters, Heavy reading | Good teacher, but the weekly readings are long and they do get discussed.
imran ECX326H1 Fall 2025
5 3 y | 5 4 5 5 | Engaging, Group work | The carbon tax debate got heated in a good way. Our team is still in touch.
4 3 y | 4 4 4 5 | Group work, Heavy reading |
4 4 y | 4 - 4 6 | Heavy reading, Helpful feedback |
imran ECX306H1 Fall 2026
5 4 y | 5 5 4 6 | Engaging, Helpful feedback | Makes a page of regressions feel like a story about real workplaces.
4 3 y | 5 4 5 5 | Engaging |
lindq ECX374H1 Winter 2026
4 5 y | 4 5 5 10 | Tough exams, Fair grading | The hardest course I have liked. Exams are tough, but nothing on them is a surprise.
5 5 y | 5 5 4 11 | Well organized, Tough exams | Every practical builds on the last one. By March I could read a real paper without panicking.
3 5 n | 3 5 4 12 | Tough exams, Fast paced |
4 4 y | 4 5 5 9 | Well organized |
4 5 y | 3 4 5 9 | Fair grading | Dry delivery, very fair marking. The rubric is posted before each report.
lindq ECX220Y1 Fall 2025
3 5 n | 3 4 4 9 | Tough exams | I passed and I am proud of it. Keep up every week or it snowballs.
4 4 y | 4 5 5 8 | Well organized, Fair grading |
4 5 y | 4 5 4 - | Tough exams, Well organized |
lindq ECX420H1 Winter 2025
5 4 y | 5 5 5 10 | Helpful feedback, Well organized | Read four drafts of my paper and got tougher each time. I am a better writer now.
4 4 y | 4 5 5 11 | Helpful feedback |
lindq ECX374H1 Fall 2026
2 5 n | 2 4 4 13 | Fast paced, Tough exams | Assumes you remember all of your statistics. I did not.
4 5 y | 4 5 5 10 | Fair grading, Tough exams |
okafo ECX101H1 Fall 2025
4 2 y | 4 3 5 3 | Engaging, Fair grading | Relaxed and funny, and stops the moment someone looks confused.
5 3 y | 5 4 5 4 | Engaging |
okafo ECX200Y1 Fall 2025
3 4 y | 4 2 4 8 | Engaging | Clear in person, but the course page was hard to navigate and deadlines moved twice.
okafo ECX101H1 Fall 2026
4 3 y | 5 3 4 4 | Clear lectures |
5 2 y | 5 4 5 4 | Clear lectures, Fair grading | I dreaded the graphs. By November I was explaining them to my roommate.
osei MTX133Y1 Fall 2024
5 4 y | 5 5 4 7 | Clear lectures, Helpful feedback | Patient with people who have not done math in a while. Never skips a step.
4 4 y | 5 5 4 7 | Clear lectures |
5 3 y | 5 4 5 6 | Clear lectures, Fair grading | Worked examples every single class. My notes became my study guide.
osei MTX133Y1 Fall 2025
4 4 y | 4 5 4 8 | Well organized, Tough exams |
5 4 y | 5 5 5 7 | Clear lectures, Well organized | I came in scared of calculus and left with an 81.
3 4 n | 4 4 3 8 | Tough exams | Lovely in class. The third test was much longer than the practice one.
4 3 y | 5 4 4 6 | Clear lectures, Lectures recorded |
osei MTX223H1 Winter 2026
4 4 y | 5 5 4 7 | Clear lectures | Draws eigenvectors as arrows that refuse to turn. I will never forget it.
5 4 y | 5 5 4 8 | Clear lectures, Helpful feedback |
4 5 y | 4 4 4 9 | Tough exams |
wrenn MTX137Y1 Fall 2024
3 5 n | 2 3 4 11 | Hard to follow, Fast paced | Clearly brilliant. The proofs come at you quickly and skip steps that only look obvious from the board.
5 5 y | 4 3 5 12 | Engaging, Fast paced | Changed how I think. Go to office hours, where everything slows down and makes sense.
2 5 n | 1 3 3 12 | Hard to follow |
wrenn MTX137Y1 Fall 2025
4 5 y | 3 3 5 10 | Fast paced, Fair grading |
3 5 y | 2 4 4 12 | Hard to follow, Fair grading | Find a study group in week one. Marks are kinder than the lectures suggest.
wrenn MTX223H1 Winter 2025
3 4 n | 2 3 4 9 | Hard to follow |
4 4 y | 3 3 4 8 | Engaging | Loves the subject and it shows. Read ahead and the lectures become a treat.
wrenn MTX223H1 Fall 2025
2 5 n | 2 2 4 10 | Hard to follow, Fast paced |
takeb STX220H1 Fall 2025
4 3 y | 4 5 5 5 | Well organized, Fair grading | Everything runs like clockwork. Quiz on Friday, solutions on Saturday.
4 2 y | 4 5 5 4 | Well organized |
3 3 y | 3 5 4 5 | Well organized, Lectures recorded | A bit monotone, but the recordings are easy to search and the notes are perfect.
5 3 y | 5 5 5 5 | Clear lectures, Well organized |
takeb STX255H1 Winter 2025
4 4 y | 4 5 4 7 | Well organized | The weekly computing exercises felt like a chore until the case study, when I realised I could just do it.
4 3 y | 4 5 5 6 | Fair grading, Helpful feedback |
takeb STX255H1 Winter 2026
5 3 y | 4 5 5 6 | Well organized, Helpful feedback | Comments on my code were specific and kind.
3 4 n | 3 5 4 8 | Attendance matters | Weekly check-ins count, which was rough with a long commute.
4 3 y | 4 5 5 7 | Well organized, Fair grading |
takeb STX365H1 Winter 2026
5 4 y | 5 5 5 8 | Engaging, Well organized | Far livelier with a small class. The election forecast project was a highlight.
takeb STX220H1 Fall 2026
4 3 y | 4 5 5 4 | Well organized, Lectures recorded |
3 3 y | 3 4 4 5 | Well organized | Solid and predictable. You will not laugh, but you will pass.
parkh STX220H1 Fall 2026
5 3 y | 5 4 4 5 | Engaging, Clear lectures | Brought a jar of candy to teach sampling. We ate the population.
4 3 y | 4 3 4 6 | Engaging |
parkh STX247H1 Winter 2026
4 4 y | 4 3 5 7 | Engaging, Fair grading |
quill CSX108H1 Fall 2025
5 3 y | 5 5 5 7 | Clear lectures, Engaging | Codes live and makes mistakes on purpose so you learn to find them.
5 2 y | 5 5 4 5 | Clear lectures, Well organized |
4 4 y | 4 5 4 9 | Well organized, Helpful feedback | No experience before this. The first month was steep, then the exercises started to feel like puzzles.
5 3 y | 5 5 5 6 | Engaging, Lectures recorded |
quill CSX108H1 Winter 2026
4 3 y | 5 4 4 7 | Clear lectures |
5 3 y | 5 5 5 6 | Clear lectures, Helpful feedback | I took this as an elective and now I am thinking about a minor.
2 4 n | 3 4 2 10 | Fast paced | Assignments took me twice the time suggested, and part marks were rare when a hidden test failed.
quill CSX148H1 Winter 2025
4 4 y | 5 4 4 9 | Clear lectures, Fast paced | Recursion finally made sense with the nested boxes demo.
4 5 y | 4 5 3 11 | Tough exams, Well organized |
quill CSX243H1 Winter 2026
5 2 y | 5 5 5 4 | Engaging, Well organized | Let me use my own concert ticket data for the project. Very satisfying.
4 2 y | 5 5 5 - | Clear lectures |
quill CSX108H1 Fall 2026
5 3 y | 5 5 4 7 | Engaging, Clear lectures |
4 3 y | 4 5 4 8 | Lectures recorded, Well organized | The online section works well if you set your own schedule. If you do not, week five hurts.
sorok CSX148H1 Fall 2025
3 5 n | 3 4 4 12 | Fast paced, Tough exams | High standards and quick lectures. I learned a lot and slept very little.
4 5 y | 4 4 5 11 | Tough exams, Fair grading |
sorok CSX148H1 Winter 2026
4 4 y | 4 4 5 10 | Fair grading, Fast paced | Tests are hard, but every mark you lose is explained.
3 4 y | 3 3 4 10 | Fast paced |
sorok CSX207H1 Fall 2026
5 4 y | 4 5 5 11 | Group work, Helpful feedback | Reviews your code like a colleague would. The project is the first thing on my resume.
4 4 y | 4 4 4 12 | Group work |
dasgu RSX100H1 Fall 2025
4 2 y | 4 3 3 4 | Group work, Engaging | High energy from start to finish. Pick your team carefully, because you keep it all term.
3 2 n | 4 3 2 4 | Group work | Fun in class, but participation marks were vague until the last week.
5 2 y | 5 4 4 3 | Engaging |
dasgu RSX250H1 Fall 2025
4 3 y | 4 4 3 6 | Group work, Engaging | Our launch plan was for an umbrella subscription. We were asked excellent, painful questions.
3 3 y | 4 3 3 5 | Group work, Attendance matters |
dasgu RSX392H1 Winter 2026
5 4 y | 5 4 4 7 | Engaging, Attendance matters | You will be called on, so read the case. Best debates I have had in this program.
4 4 y | 4 3 3 8 | Heavy reading, Engaging |
dasgu RSX100H1 Fall 2026
4 2 y | 4 4 4 3 | Engaging, Group work |
2 3 n | 3 2 2 5 | Group work, Attendance matters | A quarter of the mark rests on one team presentation, and ours fell apart.
fairb RSX219H1 Winter 2025
4 4 y | 4 5 4 7 | Well organized, Tough exams | Accounting is a language and this is a strict grammar teacher. It works.
3 4 y | 3 5 4 7 | Tough exams |
5 4 y | 5 5 4 6 | Clear lectures, Well organized |
fairb RSX219H1 Winter 2026
4 4 y | 4 5 4 8 | Well organized | Homework is only ten percent, but skipping it is how people fail the midterm.
2 5 n | 3 4 2 9 | Tough exams, Fast paced | One slip early in a question carried through and cost me most of the marks.
4 3 y | 4 5 4 6 | Well organized, Lectures recorded |
fairb RSX333H1 Winter 2026
5 5 y | 5 5 4 9 | Clear lectures, Tough exams | The case valuations are brutal and I would do every one again.
4 5 y | 4 5 3 10 | Tough exams, Heavy reading |
fairb RSX230H1 Fall 2026
4 4 y | 5 5 4 7 | Clear lectures, Well organized | The trading simulation humbled all of us in a useful way.
3 4 n | 4 4 3 8 | Tough exams |
4 4 y | - 5 4 7 | Well organized |
yeung RSX105H1 Summer 2026
5 1 y | 5 5 5 2 | Clear lectures, Engaging | I finally opened a savings account that pays interest. Everyone should take this.
5 2 y | 5 4 5 3 | Clear lectures, Fair grading |
yeung RSX332H1 Winter 2026
4 4 y | 4 3 4 8 | Engaging | Works in the industry, so the examples are current. Replies to email can take a while.
3 4 y | 4 2 4 9 | Fair grading |
mbeki PSX100H1 Fall 2024
5 2 y | 5 5 4 3 | Engaging, Clear lectures | Four hundred people in the room and it still felt like a conversation.
4 2 y | 5 4 4 4 | Engaging |
4 3 y | 4 4 3 5 | Tough exams, Engaging | The multiple choice is trickier than you expect. Know the studies, not only the terms.
mbeki PSX100H1 Fall 2025
5 2 y | 5 5 4 4 | Clear lectures, Lectures recorded |
5 3 y | 5 5 5 4 | Engaging, Well organized | Did the memory experiment live on us and we all failed it together.
3 3 y | 4 4 3 5 | Tough exams |
4 2 y | 5 4 4 3 | Engaging, Lectures recorded | The online version is fine, but go in person if you can.
mbeki PSX240H1 Winter 2026
5 3 y | 5 5 4 5 | Engaging, Heavy reading | Teaches a famous study, then shows you what went wrong when others repeated it.
4 3 y | 5 4 4 6 | Heavy reading |
4 3 y | 4 4 4 5 | Engaging, Clear lectures |
mbeki PSX100H1 Fall 2026
4 2 y | 5 4 4 4 | Clear lectures |
5 2 y | 5 5 4 3 | Engaging, Well organized | Made a 9 AM class something I looked forward to.
aziza PSX240H1 Fall 2025
3 3 y | 3 3 4 5 | Hard to follow | You can tell the research is the passion. The slides are dense, but questions are always welcome.
aziza PSX270H1 Winter 2026
4 3 y | 4 3 5 6 | Fair grading, Engaging |
4 4 y | 3 4 5 6 | Fair grading | Better every week as the course found its rhythm.
corvi PLX101H1 Fall 2025
5 3 y | 4 3 4 5 | Engaging, Heavy reading | Asks one question and then waits. The silence is terrifying and very effective.
4 3 y | 4 2 4 6 | Engaging, Helpful feedback |
3 4 n | 3 2 3 6 | Heavy reading | I never knew what the essay was supposed to look like until I got the first one back.
corvi PLX101H1 Winter 2026
4 3 y | 4 3 4 5 | Helpful feedback | Wrote more in the margins of my essay than I wrote in the essay.
5 3 y | 5 3 4 5 | Engaging |
corvi PLX275H1 Winter 2025
5 3 y | 5 3 5 6 | Engaging, Attendance matters | I changed my mind three times in one class about lying.
4 4 y | 4 2 4 7 | Heavy reading, Engaging |
hasle BIX150H1 Winter 2025
4 3 y | 4 4 5 6 | Helpful feedback, Fair grading | Kind and calm. Lab reports come back slowly, but the comments are worth the wait.
3 3 y | 4 2 4 6 | Fair grading | It took five weeks to get the first lab back, so the second repeated my mistakes.
hasle BIX115H1 Fall 2025
5 1 y | 5 4 5 2 | Engaging, Fair grading | A low-stress elective where you actually learn something. I read labels now.
4 2 y | 4 4 5 3 | Fair grading |
hasle BIX150H1 Winter 2026
4 3 y | 4 3 5 7 | Helpful feedback |
4 4 y | 5 3 4 7 | Clear lectures, Helpful feedback | We counted bugs in the snow. Ten out of ten, bring gloves.
tamas ENX200H1 Fall 2025
4 2 y | 4 4 5 4 | Engaging, Fair grading | No science background needed. The data stories are short, and you choose the topic.
tamas ENX307H1 Winter 2026
5 3 y | 5 4 4 6 | Group work, Engaging | I played an angry cottage owner at the mock hearing and have never prepared harder.
tamas ENX200H1 Fall 2026
4 2 y | 4 4 4 3 | Clear lectures |
beaul EGX140H1 Fall 2025
4 4 y | 4 4 3 6 | Heavy reading, Helpful feedback | Marks hard and explains why. My second essay went up by eleven points.
3 4 n | 4 4 2 7 | Heavy reading | A novel a week is a lot next to three other courses.
beaul EGX140H1 Winter 2026
5 3 y | 5 4 4 6 | Engaging, Helpful feedback |
4 4 y | 4 4 3 7 | Heavy reading, Helpful feedback |
beaul EGX331H1 Winter 2026
5 4 y | 5 5 4 8 | Helpful feedback, Attendance matters | The room feels safe enough to read something unfinished out loud.
eskil HIX241H1 Fall 2025
4 3 y | 4 5 4 6 | Well organized, Heavy reading | Handing us real letters and newspapers made it feel like detective work.
4 4 y | 4 5 4 7 | Heavy reading |
eskil HIX103H1 Winter 2026
5 2 y | 5 5 4 4 | Engaging, Well organized | Each city gets a playlist, a map and one surprising object.
moren LNX100Y1 Fall 2024
5 3 y | 5 5 5 6 | Engaging, Attendance matters | You speak from the first ten minutes. Awkward for a week, then great.
4 3 y | 4 5 4 6 | Attendance matters |
moren LNX100Y1 Fall 2025
5 3 y | 5 5 5 5 | Engaging, Fair grading | Four classes a week sounds like a lot, but it means very little cramming.
3 4 n | 4 4 3 8 | Attendance matters, Fast paced | Miss two days and you are behind. Lovely teacher, unforgiving pace.
`

const value = (s: string) => (s === '-' ? undefined : Number(s))

/** The nth review of a term lands in its last weeks. A full-year course is reviewed the next April. */
function written(term: string, course: string, n: number) {
  const [season, year] = term.split(' ')
  if (season === 'Fall' && course[6] === 'Y') return `${Number(year) + 1}-04-${10 + ((n * 7) % 18)}`
  if (season === 'Fall') return `${year}-12-${String(1 + ((n * 5) % 14)).padStart(2, '0')}`
  return `${year}-${season === 'Winter' ? '04' : '08'}-${10 + ((n * 7) % 18)}`
}

let [instructor, course, term] = ['', '', '']
export const reviews: Review[] = lines.trim().split('\n').flatMap((line, n): Review[] => {
  if (!line.includes('|')) {
    const [who, code, ...when] = line.split(' ')
    ;[instructor, course, term] = [who, code, when.join(' ')]
    return []
  }
  const [marks, detail, tags, text] = line.split('|').map((s) => s.trim())
  const [overall, difficulty, again] = marks.split(' ')
  const [clarity, organization, fairness, hours] = detail.split(' ').map(value)
  return [{
    id: `uoft-demo-${n}`, instructor, course, term, overall: Number(overall), difficulty: Number(difficulty), again: again === 'y',
    ...(clarity && { clarity }), ...(organization && { organization }), ...(fairness && { fairness }), ...(hours && { hours }),
    tags: tags.split(', '), ...(text && { text }), date: written(term, course, n), source: 'demo',
  }]
})
