import type { Attempt, Course, Degree, Instructor, Requirement, Season, Term, University } from '../domain/types'
import { reviews } from './nyu-reviews'
import { sections } from './sections'

// Everything here is invented. Subjects end in UX so no code can be mistaken for a real course.
const WRITING = 'Writing'
const TEXTS = 'Texts and ideas'
const CULTURES = 'Cultures and contexts'
const SOCIAL = 'Social science'
const ARTS = 'Expressive arts'
const QUANT = 'Quantitative reasoning'
const PHYSICAL = 'Physical science'
const LIFE = 'Life science'

const STERN = ['Finance', 'Accounting', 'Management', 'Marketing', 'Statistics', 'Information systems', 'Business and society', 'Communication']
const HELD = { schools: ['nyu-stern'] }

const BOTH: Season[] = ['fall', 'spring']
const ALWAYS: Season[] = ['fall', 'spring', 'summer']

/** Reads 'Problem sets 20, Midterm 30' into weighted parts. */
const syllabus = (from: string, low: number, high: number, parts: string): Course['syllabus'] => ({
  from, hours: [low, high],
  parts: parts.split(', ').map((p) => ({ name: p.replace(/ \d+$/, ''), weight: Number(/\d+$/.exec(p)?.[0]) })),
})

const courses: Course[] = ([
  { code: 'ECON-UX 1', title: 'Introduction to macroeconomics', credits: 4, dept: 'Economics', group: SOCIAL, seasons: ALWAYS,
    about: 'Growth, jobs, inflation and the policies that try to steer them.', topics: ['growth', 'inflation', 'policy'],
    official: 'An introduction to the economy as a whole. Topics include national income, unemployment, inflation, and the use of monetary and fiscal policy. Weekly recitations work through problems drawn from recent news.',
    syllabus: syllabus('Fall 2025', 4, 7, 'Problem sets 20, Midterm 30, Final exam 40, Recitation 10') },
  { code: 'ECON-UX 2', title: 'Introduction to microeconomics', credits: 4, dept: 'Economics', group: SOCIAL, seasons: ALWAYS,
    about: 'How households and firms choose, and when markets fall short.', topics: ['markets', 'prices', 'choice'],
    official: 'An introduction to the choices of consumers and firms and the markets that connect them. Students study supply and demand, competition, monopoly and externalities. Graphs and simple algebra are used throughout.',
    syllabus: syllabus('Fall 2025', 4, 7, 'Problem sets 15, Two midterms 45, Final exam 40') },
  { code: 'ECON-UX 10', title: 'Intermediate microeconomics', credits: 4, dept: 'Economics', seasons: BOTH,
    about: 'Consumer theory, production and strategy, mostly with graphs.', topics: ['consumer theory', 'firms', 'game theory'],
    official: 'A systematic treatment of consumer choice, production, market structure and strategic behavior. The course relies on graphs, with calculus used lightly. Recitations are devoted to problem solving.',
    prereq: { all: [{ course: 'ECON-UX 2', min: 'C' }, { course: 'MATH-UX 121', min: 'C' }] }, exclusions: ['ECON-UX 11'],
    syllabus: syllabus('Spring 2026', 6, 9, 'Problem sets 20, Midterm 35, Final exam 45') },
  { code: 'ECON-UX 11', title: 'Microeconomics with calculus', credits: 4, dept: 'Economics', seasons: ['spring'],
    about: 'The same ground as intermediate microeconomics, worked through with calculus.', topics: ['optimization', 'game theory', 'calculus'],
    official: 'Consumer and producer theory developed with constrained optimization. Students derive results formally and apply them to auctions, insurance and pricing. Recommended for those considering econometrics or graduate study.',
    prereq: { all: [{ course: 'ECON-UX 2', min: 'B-' }, { course: 'MATH-UX 121', min: 'B-' }] }, exclusions: ['ECON-UX 10'],
    syllabus: syllabus('Spring 2026', 8, 11, 'Problem sets 25, Midterm 30, Final exam 45') },
  { code: 'ECON-UX 12', title: 'Intermediate macroeconomics', credits: 4, dept: 'Economics', seasons: BOTH,
    about: 'Models of output, interest rates and exchange rates.', topics: ['interest rates', 'exchange rates', 'central banks'],
    official: 'Models of short-run fluctuations and long-run growth in open and closed economies. Students use them to interpret decisions by central banks and governments. A short policy memo is required.',
    prereq: { all: [{ course: 'ECON-UX 1', min: 'C' }, { course: 'MATH-UX 121' }] },
    syllabus: syllabus('Spring 2026', 5, 8, 'Problem sets 20, Policy memo 15, Midterm 25, Final exam 40') },
  { code: 'ECON-UX 18', title: 'Statistics for economists', credits: 4, dept: 'Economics', group: QUANT, seasons: BOTH,
    about: 'Probability, estimation and testing with economic examples.', topics: ['probability', 'data', 'hypothesis tests'],
    official: 'Probability, sampling, estimation and hypothesis testing for students of economics. Examples use wage, price and trade data. Statistical software is introduced in recitation.',
    prereq: { course: 'MATH-UX 121', min: 'C' }, exclusions: ['STAT-UX 103', 'PSYC-UX 10'],
    syllabus: syllabus('Fall 2025', 6, 9, 'Problem sets 25, Software labs 15, Midterm 25, Final exam 35') },
  { code: 'ECON-UX 224', title: 'Labor and inequality', credits: 4, dept: 'Economics', seasons: BOTH,
    about: 'Wages, hiring and why pay differs between workers.', topics: ['wages', 'inequality', 'policy'],
    official: 'An examination of labor supply, hiring, unions and discrimination. Students read recent empirical work and debate minimum wage and childcare policy. Assessment centers on a research brief.',
    prereq: { n: 2, of: [{ course: 'ECON-UX 1' }, { course: 'ECON-UX 2' }, { course: 'ECON-UX 18' }, { course: 'STAT-UX 103' }] },
    syllabus: syllabus('Fall 2025', 5, 7, 'Reading notes 15, Midterm 30, Research brief 35, Participation 20') },
  { code: 'ECON-UX 230', title: 'Cities, rent and transit', credits: 4, dept: 'Economics', seasons: ['fall'],
    about: 'Why rent is so high, why people crowd together anyway, and what a train line changes.', topics: ['housing', 'transit', 'urban policy'],
    official: 'The economics of urban location, housing markets and transportation. Students collect and map data from one city neighborhood. Topics include zoning, congestion pricing and segregation.',
    prereq: { course: 'ECON-UX 2', min: 'C' } },
  { code: 'ECON-UX 238', title: 'International trade', credits: 4, dept: 'Economics', seasons: BOTH,
    about: 'Why countries trade, who gains and what tariffs do.', topics: ['trade', 'tariffs', 'globalization'],
    official: 'Classical and modern theories of trade, with attention to winners and losers. Students assess tariffs, trade agreements and supply chains through short cases.',
    prereq: { all: [{ course: 'ECON-UX 1' }, { course: 'ECON-UX 2' }] },
    syllabus: syllabus('Spring 2026', 4, 6, 'Case memos 30, Midterm 30, Final exam 40') },
  { code: 'ECON-UX 245', title: 'Behavioral economics', credits: 4, dept: 'Economics', seasons: ['fall'],
    about: 'What happens to economic theory when people procrastinate, copy friends and hate losing.', topics: ['bias', 'nudges', 'experiments'],
    official: 'Departures from the standard model of choice, including loss aversion, limited attention and social preferences. Students take part in classroom experiments and design one of their own.',
    prereq: { course: 'ECON-UX 2', min: 'B-' } },
  { code: 'ECON-UX 252', title: 'Money and banking', credits: 4, dept: 'Economics', seasons: ['spring', 'summer'],
    about: 'What banks do, why they fail and how a central bank steps in.', topics: ['banks', 'interest rates', 'crises', 'finance'],
    official: 'The structure of the financial system and the conduct of monetary policy. Three historical banking panics are studied in detail. Students write a mock central bank statement.',
    prereq: { course: 'ECON-UX 1', min: 'C' },
    syllabus: syllabus('Spring 2026', 4, 6, 'Quizzes 20, Mock bank statement 20, Midterm 25, Final exam 35') },
  { code: 'ECON-UX 266', title: 'Introduction to econometrics', credits: 4, dept: 'Economics', seasons: BOTH,
    about: 'Regression with real questions and messy data.', topics: ['regression', 'causal inference', 'data'],
    official: 'Linear regression, inference and strategies for establishing cause. Labs on alternating weeks use survey and administrative data. Students complete an original empirical paper.',
    prereq: { any: [{ course: 'ECON-UX 18', min: 'C' }, { all: [{ course: 'STAT-UX 103', min: 'B' }, { course: 'MATH-UX 122' }] }] },
    syllabus: syllabus('Spring 2026', 8, 12, 'Lab reports 25, Empirical paper 30, Midterm 20, Final exam 25') },
  { code: 'ECON-UX 351', title: 'Honors research workshop', credits: 2, dept: 'Economics', seasons: BOTH,
    about: 'A small workshop for drafting and presenting an honors paper.', topics: ['research', 'writing', 'presentations'],
    official: 'Students draft, present and revise an honors paper under faculty guidance. Enrollment is limited to twelve.',
    prereq: { all: [{ course: 'ECON-UX 266', min: 'B+' }, { manual: 'Honors standing in the department' }] },
    permission: 'The Economics department has to approve your place in this workshop.' },
  { code: 'FINC-UX 2', title: 'Foundations of finance', credits: 4, dept: 'Finance', seasons: ALWAYS,
    about: 'Time value of money, risk and how to price stocks and bonds.', topics: ['stocks', 'bonds', 'risk', 'finance'],
    official: 'A rigorous introduction to valuation. Topics include discounting, bond and equity pricing, diversification and the relationship between risk and return. Spreadsheet assignments accompany the lectures.',
    prereq: { all: [{ course: 'ACCT-UX 1' }, { any: [{ course: 'STAT-UX 103', min: 'C' }, { course: 'ECON-UX 18', min: 'C' }] }] },
    reserved: { ...HELD, text: 'Sample rule: seats are held for Stern students first. Any left usually open to other schools in the last week of registration.' },
    syllabus: syllabus('Spring 2026', 6, 10, 'Problem sets 15, Two midterms 45, Final exam 40') },
  { code: 'FINC-UX 207', title: 'Corporate finance', credits: 4, dept: 'Finance', seasons: BOTH,
    about: 'How firms choose projects, raise money and pay investors back.', topics: ['valuation', 'capital', 'cases', 'finance'],
    official: 'Investment decisions, capital structure and payout policy. Teams prepare written recommendations on four company cases. Cold calling is part of the course.',
    prereq: { course: 'FINC-UX 2', min: 'C' },
    reserved: { ...HELD, text: 'Sample rule: Stern students only until the first day of classes, then open seats go to anyone with the prerequisite.' },
    syllabus: syllabus('Spring 2026', 7, 10, 'Team cases 35, Participation 15, Midterm 20, Final exam 30') },
  { code: 'FINC-UX 220', title: 'Investments', credits: 4, dept: 'Finance', seasons: BOTH,
    about: 'Building and judging a portfolio, with a term-long project.', topics: ['portfolios', 'markets', 'risk', 'finance'],
    official: 'Portfolio theory, asset pricing models and performance measurement. Teams manage a simulated fund through the term and defend it before a panel.',
    prereq: { course: 'FINC-UX 2', min: 'C' },
    reserved: { ...HELD, text: 'Sample rule: seats are held for Stern students. Others may join a waitlist two weeks before classes start.' },
    syllabus: syllabus('Spring 2026', 6, 9, 'Fund project 40, Problem sets 20, Final exam 40') },
  { code: 'FINC-UX 245', title: 'Behavioral finance', credits: 3, dept: 'Finance', seasons: BOTH,
    about: 'What psychology says about how people really invest.', topics: ['psychology', 'investing', 'bias', 'finance'],
    official: 'Evidence on overconfidence, herding and mental accounting in financial markets. Meetings are discussion based and built around one study each week.',
    prereq: { all: [{ course: 'FINC-UX 2' }, { any: [{ course: 'PSYC-UX 1' }, { course: 'ECON-UX 2' }] }] },
    reserved: { ...HELD, text: 'Sample rule: most seats are held for Stern students, with a few released to other schools after the first week of registration.' },
    syllabus: syllabus('Fall 2025', 4, 6, 'Weekly responses 30, Presentation 25, Final paper 45') },
  { code: 'FINC-UX 249', title: 'Financial modeling', credits: 2, dept: 'Finance', seasons: ['spring', 'january'],
    about: 'Hands-on spreadsheet models for valuing a company.', topics: ['valuation', 'spreadsheets', 'finance'],
    official: 'A short practical course in building a three-statement model and a discounted cash flow valuation. Work is completed in class and submitted weekly. Open to all schools.',
    prereq: { course: 'ACCT-UX 1', min: 'B-' },
    syllabus: syllabus('January 2026', 3, 5, 'Weekly models 60, Final model 40') },
  { code: 'FINC-UX 268', title: 'Climate and capital', credits: 3, dept: 'Finance', seasons: BOTH,
    about: 'How money flows toward or away from a cleaner economy, from green bonds to flood insurance.', topics: ['climate', 'green bonds', 'insurance', 'finance'],
    official: 'An overview of financing for the energy transition. Students compare public and private instruments and price the risk of one coastal project. Open to all schools.',
    prereq: { any: [{ course: 'ECON-UX 1' }, { course: 'ECON-UX 2' }] },
    syllabus: syllabus('Spring 2026', 3, 5, 'Project brief 40, Two quizzes 30, Participation 30') },
  { code: 'ACCT-UX 1', title: 'Financial accounting', credits: 4, dept: 'Accounting', seasons: ALWAYS,
    about: 'How to build, read and question a set of financial statements.', topics: ['accounting', 'financial statements'],
    official: 'The preparation and interpretation of the balance sheet, income statement and cash flow statement. Students analyze the published accounts of a company of their choice.',
    syllabus: syllabus('Fall 2025', 5, 8, 'Homework 15, Company analysis 20, Midterm 30, Final exam 35') },
  { code: 'MGMT-UX 1', title: 'Managing people and teams', credits: 4, dept: 'Management', seasons: BOTH,
    about: 'Motivation, leadership and working well in groups.', topics: ['leadership', 'teams', 'motivation'],
    official: 'A study of behavior in organizations, covering motivation, conflict, culture and leadership. Teams stay together all term and reflect on how they work.',
    syllabus: syllabus('Spring 2026', 3, 5, 'Team project 35, Reflections 20, Midterm 20, Participation 25') },
  { code: 'MGMT-UX 215', title: 'Negotiation in practice', credits: 3, dept: 'Management', seasons: ['spring', 'january', 'summer'],
    about: 'Bargain with a new partner every week, then find out what they were really after.', topics: ['negotiation', 'conflict', 'communication'],
    official: 'Principles of negotiation taught through weekly simulations and structured debriefs. Attendance is essential because partners depend on one another. Open to all schools.',
    syllabus: syllabus('January 2026', 2, 4, 'Simulations 40, Planning notes 25, Final reflection 35') },
  { code: 'MGMT-UX 300', title: 'Strategy capstone', credits: 4, dept: 'Management', seasons: BOTH,
    about: 'Bring every business course together to advise a struggling company.', topics: ['strategy', 'cases', 'consulting'],
    official: 'An integrative course taken in the final year. Teams diagnose a live business problem and present recommendations to an outside panel.',
    prereq: { all: [{ course: 'FINC-UX 2', min: 'C' }, { course: 'MKTG-UX 1' }, { course: 'MGMT-UX 1' }, { manual: 'At least 80 credits completed' }] },
    reserved: { ...HELD, text: 'Sample rule: open only to Stern students in their final year. Seats do not open to other schools.' } },
  { code: 'MKTG-UX 1', title: 'Introduction to marketing', credits: 4, dept: 'Marketing', seasons: ALWAYS,
    about: 'Understanding customers and building an offer around them.', topics: ['customers', 'branding', 'pricing'],
    official: 'Core ideas in segmentation, positioning, pricing, distribution and promotion. Teams create a launch plan for a small local business.',
    syllabus: syllabus('Fall 2025', 4, 6, 'Launch plan 35, Quizzes 25, Final exam 25, Participation 15') },
  { code: 'MKTG-UX 205', title: 'Consumer behavior', credits: 4, dept: 'Marketing', seasons: ['fall'],
    about: 'Why people buy things they never planned to.', topics: ['customers', 'psychology', 'research'],
    official: 'Psychological and social influences on purchase and use. Students run interviews and an observational study in a store or on a street.',
    prereq: { any: [{ course: 'MKTG-UX 1' }, { course: 'PSYC-UX 1', min: 'B' }] },
    reserved: { ...HELD, text: 'Sample rule: half the seats are held for Stern students until the middle of registration, then all open seats are released.' },
    syllabus: syllabus('Fall 2025', 4, 7, 'Field study 40, Midterm 25, Final paper 35') },
  { code: 'MKTG-UX 215', title: 'Brand strategy', credits: 4, dept: 'Marketing', seasons: ['fall'],
    about: 'What makes a brand worth more than the thing it sells.', topics: ['branding', 'strategy', 'cases'],
    official: 'The creation, measurement and repair of brands. Cases cover a sneaker relaunch, a failed soda and a city tourism campaign. Teams complete a brand audit.',
    prereq: { course: 'MKTG-UX 1', min: 'C' },
    reserved: { ...HELD, text: 'Sample rule: Stern students register first. Remaining seats usually open to other schools in the last week of registration.' } },
  { code: 'MKTG-UX 230', title: 'Marketing analytics', credits: 4, dept: 'Marketing', seasons: ['spring'],
    about: 'Test ads, read dashboards and say honestly what worked.', topics: ['data', 'experiments', 'advertising'],
    official: 'Quantitative tools for marketing decisions, including experiments, attribution and customer value. Assignments use a simulated online store. Open to all schools.',
    prereq: { any: [{ course: 'STAT-UX 103', min: 'C' }, { course: 'ECON-UX 18', min: 'C' }, { course: 'PSYC-UX 10', min: 'C' }] },
    syllabus: syllabus('Spring 2026', 5, 7, 'Analytics assignments 45, Team experiment 30, Final exam 25') },
  { code: 'STAT-UX 103', title: 'Statistics for business', credits: 4, dept: 'Statistics', group: QUANT, seasons: ALWAYS,
    about: 'Data, probability and regression with business cases.', topics: ['data', 'probability', 'regression'], exclusions: ['ECON-UX 18', 'PSYC-UX 10'],
    official: 'Descriptive statistics, probability, inference and regression for business decisions. Cases draw on airline delays, menu prices and hiring data.',
    syllabus: syllabus('Fall 2025', 5, 8, 'Homework 20, Case report 15, Two midterms 35, Final exam 30') },
  { code: 'INFO-UX 1', title: 'Information systems in business', credits: 4, dept: 'Information systems', seasons: ['fall'],
    about: 'How companies store, move and protect what they know.', topics: ['databases', 'security', 'technology'],
    official: 'The role of information technology in organizations, with practical work in databases and process design. Students map and improve a real process on campus.',
    syllabus: syllabus('Fall 2025', 4, 6, 'Database labs 35, Process project 30, Final exam 35') },
  { code: 'SOIM-UX 6', title: 'Business and its publics', credits: 4, dept: 'Business and society', seasons: BOTH,
    about: 'What companies owe the people around them, argued out in small discussions.', topics: ['ethics', 'policy', 'debate'],
    official: 'Essays, court decisions and films about the place of business in public life. A plenary lecture is followed by small discussion sections with regular writing.',
    syllabus: syllabus('Spring 2026', 4, 6, 'Essays 60, Debate 15, Participation 25') },
  { code: 'COMM-UX 100', title: 'Speaking and presenting', credits: 4, dept: 'Communication', seasons: ['fall'],
    about: 'Learn to explain a hard idea out loud without reading your slides.', topics: ['presentations', 'communication', 'persuasion'],
    official: 'Strategy and delivery in professional communication. Each student gives five recorded talks and receives individual coaching.',
    syllabus: syllabus('Fall 2025', 3, 5, 'Five talks 70, Peer feedback 15, Participation 15') },
  { code: 'MATH-UX 121', title: 'Calculus one', credits: 4, dept: 'Mathematics', group: QUANT, seasons: ALWAYS,
    about: 'Limits, derivatives and the first integrals.', topics: ['limits', 'derivatives', 'integrals'],
    official: 'Limits, continuity, differentiation with applications, and an introduction to integration. Common exams are given across all lectures.',
    syllabus: syllabus('Fall 2025', 6, 10, 'Weekly quizzes 15, Homework 10, Two midterms 40, Final exam 35') },
  { code: 'MATH-UX 122', title: 'Calculus two', credits: 4, dept: 'Mathematics', group: QUANT, seasons: BOTH,
    about: 'Integration methods, series and an introduction to differential equations.', topics: ['integrals', 'series'],
    official: 'Techniques of integration, improper integrals, sequences and series, and simple differential equations. Common exams are given across all lectures.',
    prereq: { course: 'MATH-UX 121', min: 'C' },
    syllabus: syllabus('Spring 2026', 7, 11, 'Weekly quizzes 15, Homework 10, Two midterms 40, Final exam 35') },
  { code: 'CSCI-UX 2', title: 'Introduction to programming', credits: 4, dept: 'Computer science', group: QUANT, seasons: ALWAYS,
    about: 'Writing and testing small programs. No experience needed.', topics: ['programming', 'python', 'testing'],
    official: 'An introduction to programming for students with no background. Topics include variables, loops, functions, files and testing. Students finish by building a small game or tool.',
    syllabus: syllabus('Fall 2025', 6, 9, 'Assignments 40, Midterm 20, Final project 20, Final exam 20') },
  { code: 'CSCI-UX 101', title: 'Data structures', credits: 4, dept: 'Computer science', group: QUANT, seasons: BOTH,
    about: 'Lists, trees and recursion, with a weekly lab.', topics: ['programming', 'recursion', 'trees'],
    official: 'The design and analysis of fundamental data structures. Weekly labs accompany larger programming assignments. Students compare the cost of competing solutions.',
    prereq: { any: [{ course: 'CSCI-UX 2', min: 'C' }, { manual: 'A passing score on the department placement test' }] },
    syllabus: syllabus('Spring 2026', 9, 13, 'Assignments 35, Labs 15, Midterm 20, Final exam 30') },
  { code: 'CSCI-UX 230', title: 'Working with data', credits: 4, dept: 'Computer science', seasons: BOTH,
    about: 'Clean, question and chart messy public data, then explain what it does not show.', topics: ['data', 'python', 'visualization'],
    official: 'Practical methods for collecting, cleaning, modeling and presenting data. Students work with public records on noise, trees and transit. A public-facing report is required.',
    prereq: { all: [{ course: 'CSCI-UX 2', min: 'C+' }, { any: [{ course: 'ECON-UX 18' }, { course: 'STAT-UX 103' }, { course: 'PSYC-UX 10' }] }] },
    syllabus: syllabus('Fall 2026', 6, 9, 'Notebooks 40, Midterm 20, Public report 40') },
  { code: 'CSCI-UX 265', title: 'Algorithms and the public', credits: 4, dept: 'Computer science', seasons: ['fall'],
    about: 'Who gets a loan, a feed or a parole hearing when software decides.', topics: ['ethics', 'policy', 'machine learning'],
    official: 'An examination of automated decisions in public life. Students audit one system using published records and present findings at an open session.',
    prereq: { any: [{ course: 'CSCI-UX 2' }, { course: 'CORE-UX 8', min: 'B' }] } },
  { code: 'EXPO-UX 5', title: 'Writing as inquiry', credits: 4, dept: 'Writing', group: WRITING, seasons: BOTH,
    about: 'Essays built from close reading, drafts and feedback.', topics: ['essays', 'research', 'writing'],
    official: 'A workshop in reading and essay writing. Students develop three essays through successive drafts and individual conferences. Attendance is required.',
    syllabus: syllabus('Fall 2025', 5, 8, 'First essay 20, Second essay 30, Research essay 35, Workshop 15') },
  { code: 'CRWR-UX 100', title: 'The craft of creative writing', credits: 4, dept: 'Creative writing', group: ARTS, seasons: BOTH,
    about: 'Try stories, poems and true essays before you pick a favorite.', topics: ['fiction', 'poetry', 'writing'],
    official: 'An introduction to fiction, poetry and creative nonfiction. Short exercises lead to one finished piece in each form. No previous experience is expected.',
    syllabus: syllabus('Fall 2025', 4, 6, 'Exercises 30, Finished pieces 45, Workshop 25') },
  { code: 'CRWR-UX 210', title: 'Fiction workshop', credits: 4, dept: 'Creative writing', seasons: ['spring'],
    about: 'Write two short stories and get them read closely by the whole room.', topics: ['fiction', 'short stories', 'workshop'],
    official: 'A workshop in the short story. Each student submits two stories and one substantial revision, with weekly published reading.',
    prereq: { any: [{ course: 'CRWR-UX 100', min: 'B-' }, { manual: 'A ten-page writing sample accepted by the program' }] },
    syllabus: syllabus('Spring 2026', 5, 8, 'Two stories 50, Revision 25, Written responses 25') },
  { code: 'CRWR-UX 215', title: 'Poetry workshop', credits: 4, dept: 'Creative writing', seasons: ['fall'],
    about: 'A poem a week, read aloud, taken apart and put back together.', topics: ['poetry', 'form', 'workshop'],
    official: 'A workshop in contemporary poetry with attention to line, image and sound. The term ends with a chapbook and a public reading.',
    prereq: { course: 'CRWR-UX 100' } },
  { code: 'CRWR-UX 220', title: 'True stories', credits: 4, dept: 'Creative writing', seasons: BOTH,
    about: 'Essays about real things, reported on foot around the city.', topics: ['nonfiction', 'essays', 'reporting'],
    official: 'Creative nonfiction, from the personal essay to reported features. Students gather material through interviews and observation in the city.',
    prereq: { course: 'EXPO-UX 5', min: 'B' },
    syllabus: syllabus('Spring 2026', 4, 7, 'Three essays 60, Field notebook 20, Workshop 20') },
  { code: 'CORE-UX 5', title: 'Epics and their afterlives', credits: 4, dept: 'Core program', group: TEXTS, seasons: BOTH,
    about: 'Monsters, long journeys and why every century rewrites them.', topics: ['epics', 'myth', 'literature'],
    official: 'Ancient epics from Mesopotamia, Greece and India read beside modern retellings in fiction, film and comics. Two analytical essays and an imitation are required.',
    syllabus: syllabus('Spring 2026', 5, 8, 'Two essays 50, Creative imitation 15, Final exam 25, Recitation 10') },
  { code: 'CORE-UX 8', title: 'Arguments about freedom', credits: 4, dept: 'Core program', group: TEXTS, seasons: BOTH,
    about: 'What people have meant by being free, from prison letters to protest songs.', topics: ['philosophy', 'politics', 'debate'],
    official: 'Philosophical, legal and literary accounts of freedom. Readings are short and discussed closely. Students lead one session in pairs.' },
  { code: 'CORE-UX 20', title: 'Global cities year seminar', credits: 4, dept: 'Core program', group: CULTURES, seasons: ['fall'],
    about: 'One seminar across two terms on life in six world cities. Credit is earned at the end.', topics: ['cities', 'migration', 'history'],
    official: 'A two-term seminar comparing Lagos, Lima, Naples, Istanbul, Mumbai and Osaka through maps, novels and film. Credit is awarded on completion of the second term.',
    syllabus: syllabus('Fall 2025', 3, 5, 'City portfolio 50, Presentation 20, Participation 30') },
  { code: 'CORE-UX 24', title: 'Energy and the environment', credits: 4, dept: 'Core program', group: PHYSICAL, seasons: BOTH,
    about: 'The physics and policy of energy, with a lab every second week.', topics: ['energy', 'climate', 'lab work'],
    official: 'The physical principles behind power generation, storage and warming. Laboratory sessions on alternating weeks include building a small wind turbine. High school algebra is sufficient.',
    syllabus: syllabus('Fall 2025', 4, 6, 'Lab reports 30, Quizzes 20, Midterm 20, Final exam 30') },
  { code: 'CORE-UX 35', title: 'Becoming human', credits: 4, dept: 'Core program', group: LIFE, seasons: ['fall'],
    about: 'Bones, tools and genes that tell how our species got here.', topics: ['evolution', 'fossils', 'genetics'],
    official: 'The fossil, archaeological and genetic evidence for human evolution. Recitations use skull casts and stone tool replicas.' },
  { code: 'CORE-UX 51', title: 'Cultures of the Indian Ocean', credits: 4, dept: 'Core program', group: CULTURES, seasons: BOTH,
    about: 'Trade, belief and storytelling around the Indian Ocean.', topics: ['trade', 'religion', 'literature'],
    official: 'Connections among East Africa, Arabia, South Asia and Southeast Asia from the monsoon trade to the present. Sources include travel writing, music and textiles.',
    syllabus: syllabus('Spring 2026', 4, 6, 'Object essay 25, Research essay 35, Final exam 30, Recitation 10') },
  { code: 'CORE-UX 62', title: 'Food and empire', credits: 4, dept: 'Core program', group: CULTURES, seasons: ['january', 'fall'],
    about: 'Sugar, tea and chili peppers as a way into world history.', topics: ['food', 'empire', 'history'],
    official: 'A history of empire told through six ingredients. The course includes a market visit and a researched recipe history. The January version meets daily.',
    syllabus: syllabus('January 2026', 4, 6, 'Recipe history 40, Quizzes 30, Participation 30') },
  { code: 'BIOL-UX 11', title: 'Principles of biology', credits: 4, dept: 'Biology', group: LIFE, seasons: ['spring', 'summer'],
    about: 'Cells, genes and evolution for students from any field.', topics: ['cells', 'genetics', 'evolution'],
    official: 'An overview of cell biology, inheritance, evolution and ecology. A weekly laboratory is required. The course does not lead into the biology major.',
    syllabus: syllabus('Spring 2026', 5, 8, 'Lab notebook 25, Two midterms 40, Final exam 35') },
  { code: 'BIOL-UX 25', title: 'Brain and behavior', credits: 4, dept: 'Biology', group: LIFE, seasons: BOTH,
    about: 'What a few pounds of tissue has to do with fear, sleep and falling in love.', topics: ['brain', 'neurons', 'behavior'],
    official: 'The biological basis of perception, movement, emotion and memory. Clinical cases introduce each unit. No science background is assumed.',
    syllabus: syllabus('Spring 2026', 4, 7, 'Quizzes 30, Case write-ups 30, Final exam 40') },
  { code: 'ASTR-UX 1', title: 'Reading the night sky', credits: 4, dept: 'Astronomy', group: PHYSICAL, seasons: BOTH,
    about: 'Stars, planets and how anyone could possibly know how far away they are.', topics: ['stars', 'planets', 'telescopes'],
    official: 'A descriptive survey of the solar system, stars and galaxies. Two rooftop observing nights are arranged, weather permitting. Mathematics is limited to simple ratios.',
    syllabus: syllabus('Spring 2026', 3, 5, 'Observing log 25, Quizzes 35, Final exam 40') },
  { code: 'ARTH-UX 2', title: 'Looking at modern art', credits: 4, dept: 'Art history', group: ARTS, seasons: BOTH,
    about: 'Painting, sculpture and film since 1850, with museum visits.', topics: ['painting', 'film', 'museums'],
    official: 'Major movements in modern art studied through close looking. Several sessions meet at museums in the city. Two visual analyses are required.',
    syllabus: syllabus('Fall 2025', 3, 6, 'Visual analyses 50, Midterm 20, Final exam 30') },
  { code: 'ARTH-UX 110', title: 'Architecture on foot', credits: 4, dept: 'Art history', group: ARTS, seasons: ['spring', 'summer'],
    about: 'Learn to read a city block, from cornice to coffee cart.', topics: ['architecture', 'cities', 'walking tours'],
    official: 'The built environment of the city from row house to glass tower. Every second week meets outdoors. Students produce a guided walk of one street.' },
  { code: 'MUSC-UX 100', title: 'Listening to music', credits: 2, dept: 'Music', group: ARTS, seasons: ['fall', 'spring', 'january'],
    about: 'Learn to hear form, rhythm and style across traditions.', topics: ['rhythm', 'listening', 'jazz'],
    official: 'Guided listening across jazz, classical, West African and popular traditions. No ability to read music is needed. One live concert is required.',
    syllabus: syllabus('January 2026', 2, 3, 'Listening journal 50, Concert report 20, Final quiz 30') },
  { code: 'PSYC-UX 1', title: 'Introduction to psychology', credits: 4, dept: 'Psychology', group: SOCIAL, seasons: ALWAYS,
    about: 'Memory, perception, development and mental health.', topics: ['memory', 'perception', 'behavior'],
    official: 'A survey of the scientific study of mind and behavior. Recitations replicate classic experiments. Students take part in studies or complete a written alternative.',
    syllabus: syllabus('Fall 2025', 4, 6, 'Two midterms 50, Final exam 30, Recitation 15, Study participation 5') },
  { code: 'PSYC-UX 10', title: 'Statistics for behavioral research', credits: 4, dept: 'Psychology', group: QUANT, seasons: BOTH,
    about: 'The numbers behind experiments, taught for people who do not love numbers.', topics: ['data', 'experiments', 'hypothesis tests'],
    official: 'Descriptive and inferential statistics for psychological research, through analysis of variance. Students analyze data collected in class.',
    exclusions: ['ECON-UX 18', 'STAT-UX 103'],
    syllabus: syllabus('Spring 2026', 5, 7, 'Homework 30, Two midterms 40, Data project 30') },
  { code: 'PSYC-UX 110', title: 'Cognition', credits: 4, dept: 'Psychology', seasons: ['fall'],
    about: 'Attention, memory and language, and all the ways they trip up.', topics: ['memory', 'attention', 'language'],
    official: 'Theories and experiments on attention, memory, language and reasoning. Students complete four online demonstrations and interpret the results.',
    prereq: { course: 'PSYC-UX 1', min: 'C' } },
  { code: 'PSYC-UX 125', title: 'Social psychology', credits: 4, dept: 'Psychology', seasons: BOTH,
    about: 'Why we follow crowds, judge strangers and help some people but not others.', topics: ['groups', 'persuasion', 'identity'],
    official: 'The influence of others on thought and action. Topics include conformity, prejudice, attraction and helping. A field observation is required.',
    prereq: { course: 'PSYC-UX 1' },
    syllabus: syllabus('Spring 2026', 4, 6, 'Field observation 25, Two midterms 45, Final paper 30') },
  { code: 'PSYC-UX 210', title: 'Laboratory in cognition', credits: 4, dept: 'Psychology', seasons: ['fall'],
    about: 'Design an experiment, run it on real people and write it up.', topics: ['experiments', 'research', 'data'],
    official: 'Research methods applied to memory and attention. Pairs design, conduct and report an original experiment. Enrollment is limited by laboratory space.',
    prereq: { all: [{ course: 'PSYC-UX 110', min: 'B-' }, { any: [{ course: 'PSYC-UX 10', min: 'C' }, { course: 'ECON-UX 18', min: 'C' }, { course: 'STAT-UX 103', min: 'C' }] }] },
    permission: 'The lab instructor has to approve your place. Ask the Psychology department before registration.' },
  { code: 'PSYC-UX 232', title: 'How people decide', credits: 4, dept: 'Psychology', seasons: ['spring'],
    about: 'Shortcuts, regret and the odd things we do under pressure.', topics: ['decisions', 'risk', 'bias'],
    official: 'A seminar on judgment under uncertainty with examples from medicine, sport and law. Weekly responses prepare the discussion.',
    prereq: { any: [{ course: 'PSYC-UX 1' }, { course: 'ECON-UX 2' }] },
    syllabus: syllabus('Spring 2025', 4, 6, 'Weekly responses 30, Discussion lead 20, Final paper 50') },
  { code: 'PSYC-UX 245', title: 'Clinical psychology', credits: 4, dept: 'Psychology', seasons: ['fall'],
    about: 'How psychologists understand distress and what helps.', topics: ['mental health', 'therapy', 'research'],
    official: 'An introduction to diagnosis, treatment and evidence in clinical work. The course examines how definitions of illness change across time and place.',
    prereq: { n: 2, of: [{ course: 'PSYC-UX 1', min: 'C' }, { course: 'PSYC-UX 110' }, { course: 'PSYC-UX 125' }, { course: 'BIOL-UX 25' }] } },
  { code: 'SPAN-UX 1', title: 'Beginning Spanish', credits: 4, dept: 'Languages', seasons: ALWAYS,
    about: 'Start from zero and hold a short conversation by the end.', topics: ['spanish', 'conversation', 'grammar'],
    official: 'An intensive beginning course that develops speaking, listening, reading and writing. Classes meet four days a week and are conducted mostly in Spanish.',
    syllabus: syllabus('Fall 2025', 4, 6, 'Oral exams 30, Quizzes 30, Compositions 20, Participation 20') },
  { code: 'SPAN-UX 2', title: 'Intermediate Spanish', credits: 4, dept: 'Languages', seasons: BOTH,
    about: 'Longer stories, more tenses and a neighborhood interview.', topics: ['spanish', 'conversation', 'reading'],
    official: 'A review and extension of grammar through short fiction and news. Students interview a Spanish speaker and present the conversation in class.',
    prereq: { any: [{ course: 'SPAN-UX 1', min: 'C' }, { manual: 'Placement by the language department' }] },
    syllabus: syllabus('Spring 2026', 4, 6, 'Interview project 25, Oral exams 25, Quizzes 30, Participation 20') },
  { code: 'SPAN-UX 9', title: 'Spanish conversation, full year', credits: 4, dept: 'Languages', seasons: ['fall'],
    about: 'One relaxed evening a week across two terms. Credit is earned at the end.', topics: ['spanish', 'conversation', 'film'],
    official: 'Guided conversation based on film, music and current events. The course runs through the fall and spring, with credit awarded on completion of the second term.' },
  { code: 'JAPN-UX 1', title: 'Beginning Japanese', credits: 4, dept: 'Languages', seasons: ['fall'],
    about: 'Two alphabets, polite phrases and your first hundred characters.', topics: ['japanese', 'writing systems', 'conversation'],
    official: 'Elementary spoken and written Japanese. Students learn both syllabaries and approximately one hundred characters. Daily practice is expected.' },
  { code: 'ASLX-UX 1', title: 'American Sign Language one', credits: 4, dept: 'Languages', seasons: BOTH,
    about: 'A visual language and the community that built it, taught without speaking.', topics: ['sign language', 'conversation', 'deaf culture'],
    official: 'Basic vocabulary, grammar and conversation in American Sign Language, with an introduction to Deaf history and culture. Classes are held with voices off.',
    syllabus: syllabus('Spring 2026', 3, 5, 'Signed dialogues 40, Quizzes 30, Event report 10, Participation 20') },
] satisfies Omit<Course, 'level' | 'school'>[]).map((c) => ({
  // Numbers below 100 are introductory here, so they share the 100 level.
  ...c, level: Math.max(100, Math.floor(Number(c.code.split(' ')[1]) / 100) * 100),
  school: STERN.includes(c.dept) ? 'nyu-stern' : 'nyu-cas',
}))

const instructors: Instructor[] = [
  { id: 'halvo', name: 'Bettina Halvorstead', title: 'Clinical associate professor', dept: 'Economics', taught: { 'ECON-UX 1': ['Fall 2024', 'Fall 2025', 'Spring 2026', 'Fall 2026'], 'ECON-UX 12': ['Spring 2025', 'Spring 2026'] } },
  { id: 'oyela', name: 'Kunle Oyelaran-Finch', title: 'Associate professor', dept: 'Economics', taught: { 'ECON-UX 2': ['Fall 2024', 'Fall 2025'], 'ECON-UX 10': ['Spring 2025', 'Spring 2026', 'Fall 2026'] } },
  { id: 'zelen', name: 'Mirka Zelenbrook', title: 'Professor', dept: 'Economics', taught: { 'ECON-UX 18': ['Fall 2024', 'Fall 2025', 'Fall 2026'], 'ECON-UX 11': ['Spring 2026'], 'ECON-UX 266': ['Spring 2025', 'Spring 2026'], 'STAT-UX 103': ['Spring 2025'] } },
  { id: 'achar', name: 'Vikrant Acharwell', title: 'Assistant professor', dept: 'Economics', taught: { 'ECON-UX 238': ['Spring 2025', 'Spring 2026'], 'ECON-UX 224': ['Fall 2025'], 'ECON-UX 230': ['Fall 2026'] } },
  { id: 'bramm', name: 'Ingrid Brammelow', title: 'Adjunct instructor', dept: 'Economics', taught: { 'ECON-UX 1': ['Summer 2025', 'Fall 2026'], 'ECON-UX 2': ['Spring 2026'], 'ECON-UX 252': ['Spring 2026'], 'ECON-UX 245': ['Fall 2025'] } },
  { id: 'delma', name: 'Rosalind Delmarsh', title: 'Clinical professor', dept: 'Finance', taught: { 'FINC-UX 2': ['Fall 2024', 'Fall 2025', 'Spring 2026', 'Fall 2026'], 'FINC-UX 207': ['Spring 2025', 'Spring 2026'] } },
  { id: 'nakag', name: 'Jun Nakagrove', title: 'Assistant professor', dept: 'Finance', taught: { 'FINC-UX 220': ['Spring 2025', 'Spring 2026'], 'FINC-UX 245': ['Fall 2025', 'Fall 2026'], 'FINC-UX 249': ['January 2026'] } },
  { id: 'mirza', name: 'Kaveh Mirzalune', title: 'Adjunct associate professor', dept: 'Finance', taught: { 'FINC-UX 2': ['Fall 2026'], 'FINC-UX 268': ['Spring 2026'] } },
  { id: 'pembe', name: 'Calloway Pembersea', title: 'Clinical assistant professor', dept: 'Accounting', taught: { 'ACCT-UX 1': ['Fall 2024', 'Fall 2025', 'Spring 2026', 'Fall 2026'] } },
  { id: 'soria', name: 'Inmaculada Soriabeck', title: 'Clinical associate professor', dept: 'Management', taught: { 'MGMT-UX 1': ['Spring 2025', 'Spring 2026', 'Fall 2026'], 'MKTG-UX 1': ['Fall 2025'], 'MGMT-UX 215': ['January 2026'] } },
  { id: 'ferro', name: 'Yael Ferrowick', title: 'Assistant professor', dept: 'Marketing', taught: { 'MKTG-UX 1': ['Fall 2026'], 'MKTG-UX 205': ['Fall 2025'], 'MKTG-UX 230': ['Spring 2026'] } },
  { id: 'nwosu', name: 'Chidera Nwosuland', title: 'Senior lecturer', dept: 'Statistics', taught: { 'STAT-UX 103': ['Fall 2025', 'Fall 2026'], 'PSYC-UX 10': ['Spring 2026'] } },
  { id: 'wexle', name: 'Dov Wexlerby', title: 'Professor', dept: 'Mathematics', taught: { 'MATH-UX 121': ['Fall 2024', 'Fall 2025', 'Fall 2026'], 'MATH-UX 122': ['Spring 2025', 'Spring 2026'] } },
  { id: 'dubre', name: 'Lucien Dubrevoire', title: 'Lecturer', dept: 'Mathematics', taught: { 'MATH-UX 121': ['Spring 2026', 'Fall 2026'] } },
  { id: 'adeba', name: 'Folasade Adebanks', title: 'Clinical professor', dept: 'Computer science', taught: { 'CSCI-UX 2': ['Spring 2025', 'Fall 2025', 'Fall 2026'], 'CSCI-UX 101': ['Spring 2026'] } },
  { id: 'hirak', name: 'Sunniva Hirakawell', title: 'Adjunct instructor', dept: 'Computer science', taught: { 'CSCI-UX 2': ['Spring 2026'], 'CSCI-UX 230': ['Fall 2026'] } },
  { id: 'trevi', name: 'Giacinta Trevinholm', title: 'Senior lecturer', dept: 'Writing', taught: { 'EXPO-UX 5': ['Fall 2025', 'Spring 2026', 'Fall 2026'], 'CRWR-UX 220': ['Spring 2025'] } },
  { id: 'castl', name: 'Thandeka Castlemoor', title: 'Lecturer', dept: 'Creative writing', taught: { 'CRWR-UX 100': ['Fall 2025'], 'CRWR-UX 210': ['Spring 2026'], 'EXPO-UX 5': ['Fall 2026'] } },
  { id: 'okafo', name: 'Emeka Okaforde', title: 'Associate professor', dept: 'Core program', taught: { 'CORE-UX 20': ['Fall 2025', 'Fall 2026'], 'CORE-UX 51': ['Spring 2026'], 'CORE-UX 62': ['January 2026'] } },
  // Has taught before but nobody has written a review.
  { id: 'vanho', name: 'Pieter Vanhollow', title: 'Professor', dept: 'Core program', taught: { 'CORE-UX 5': ['Spring 2026'], 'CORE-UX 8': ['Fall 2025'] } },
  { id: 'lysan', name: 'Petra Lysanderoth', title: 'Professor', dept: 'Biology', taught: { 'BIOL-UX 11': ['Spring 2025', 'Spring 2026'], 'CORE-UX 24': ['Fall 2025'] } },
  { id: 'quill', name: 'Odalys Quillfeather', title: 'Clinical associate professor', dept: 'Psychology', taught: { 'PSYC-UX 1': ['Fall 2024', 'Fall 2025', 'Fall 2026'], 'PSYC-UX 125': ['Spring 2026'], 'PSYC-UX 232': ['Spring 2025'] } },
  { id: 'renso', name: 'Mateus Rensolvay', title: 'Assistant professor', dept: 'Psychology', taught: { 'PSYC-UX 1': ['Spring 2026'], 'PSYC-UX 110': ['Fall 2025'], 'BIOL-UX 25': ['Spring 2026'] } },
  { id: 'ibane', name: 'Itziar Ibanesque', title: 'Language lecturer', dept: 'Languages', taught: { 'SPAN-UX 1': ['Fall 2025'], 'SPAN-UX 2': ['Spring 2026'], 'SPAN-UX 9': ['Fall 2026'] } },
  // New this year, so there is no teaching history to show.
  { id: 'garro', name: 'Noor Garroway', title: 'Assistant professor', dept: 'Art history', taught: {} },
]

const spring = sections('s27', `
ECON-UX 1
LEC 001 | MW 9:30-10:45 | halvo | @marlowe
LEC 002 | TR 14:00-15:15 | halvo | full; @marlowe
LEC 003 | TR 11:00-12:15 | bramm | @pell
RCT 004 | F 9:30-10:45 | | with LEC 001; @pell
RCT 005 | F 11:00-12:15 | | with LEC 001; @pell
RCT 006 | F 12:30-13:45 | | with LEC 002; @pell
RCT 007 | W 17:00-18:15 | | with LEC 003; @pell
ECON-UX 2
LEC 001 | TR 11:00-12:15 | oyela | @marlowe
LEC 002 | MW 15:30-16:45 | bramm | @pell
RCT 003 | M 8:00-9:15 | | with LEC 001; @pell
RCT 004 | W 12:30-13:45 | | with LEC 001; full; @pell
RCT 005 | F 14:00-15:15 | | with LEC 002; @pell
RCT 006 | R 17:00-18:15 | | with LEC 002; @pell
ECON-UX 10
LEC 001 | MW 11:00-12:15 | oyela | @marlowe
LEC 002 | TR 9:30-10:45 | oyela | @marlowe
RCT 003 | F 11:00-12:15 | | with LEC 001; @pell
RCT 004 | T 17:00-18:15 | | with LEC 001; @pell
RCT 005 | F 9:30-10:45 | | with LEC 002; @pell
RCT 006 | W 17:00-18:15 | | with LEC 002; @pell
ECON-UX 11
LEC 001 | TR 12:30-13:45 | zelen | @marlowe
RCT 002 | F 14:00-15:15 | | with LEC 001; @marlowe
ECON-UX 12
LEC 001 | MW 14:00-15:15 | halvo | @marlowe
LEC 002 | TR 15:30-16:45 | | cancelled
RCT 003 | F 12:30-13:45 | | with LEC 001; @pell
RCT 004 | F 14:00-15:15 | | with LEC 002; cancelled
ECON-UX 18
LEC 001 | TR 9:30-10:45 | zelen | @marlowe
RCT 002 | W 9:30-10:45 | | with LEC 001; @pell
RCT 003 | F 9:30-10:45 | | with LEC 001; @pell
ECON-UX 224
LEC 001 | MW 12:30-13:45 | achar | @pell
ECON-UX 238
LEC 001 | TR 14:00-15:15 | achar | @pell
LEC 002 | M 17:00-19:30 | achar | @marlowe
ECON-UX 252
LEC 001 | TR 15:30-16:45 | bramm | @quimby
ECON-UX 266
LEC 001 | MW 15:30-16:45 | zelen | @marlowe
LAB 002 | R 16:00-17:45 odd | | with LEC 001; @tanager
LAB 003 | R 16:00-17:45 even | | with LEC 001; @tanager
ECON-UX 351
LEC 001 | F 11:00-12:40 | zelen | @marlowe
FINC-UX 2
LEC 001 | MW 11:00-12:15 | delma | @quimby
LEC 002 | TR 11:00-12:15 | mirza | @quimby
FINC-UX 207
LEC 001 | MW 14:00-15:15 | delma | @quimby
LEC 002 | TR 17:00-18:15 | mirza | @corbel
FINC-UX 220
LEC 001 | TR 15:30-16:45 | nakag | @corbel
FINC-UX 245
LEC 001 | W 18:00-20:30 | nakag | @corbel
FINC-UX 249
LEC 001 | F 9:30-11:10 | nakag | @quimby
FINC-UX 268
LEC 001 | T 14:00-16:30 | mirza | @corbel
ACCT-UX 1
LEC 001 | TR 8:00-9:15 | pembe | @quimby
LEC 002 | MW 17:00-18:15 | pembe | @quimby
MGMT-UX 1
LEC 001 | TR 9:30-10:45 | soria | @corbel
LEC 002 | MW 14:00-15:15 | soria | @corbel
RCT 003 | tba | | with LEC 001
RCT 004 | F 12:30-13:45 | | with LEC 002; @corbel
MGMT-UX 215
LEC 001 | R 14:00-16:30 | soria | @corbel
MGMT-UX 300
LEC 001 | T 18:00-20:30 | soria | @quimby
MKTG-UX 1
LEC 001 | MW 9:30-10:45 | soria | @corbel
LEC 002 | async | ferro
MKTG-UX 230
LEC 001 | MW 12:30-13:45 | ferro | @corbel
STAT-UX 103
LEC 001 | MW 15:30-16:45 | nwosu | @quimby
LEC 002 | F 14:00-16:45 | zelen | @quimby
SOIM-UX 6
LEC 001 | TR 12:30-13:45 | | @quimby
MATH-UX 121
LEC 001 | MW 8:00-9:15 | wexle | @marlowe
LEC 002 | TR 12:30-13:45 | dubre | @marlowe
RCT 003 | F 8:00-9:15 | | with LEC 001; @pell
RCT 004 | F 11:00-12:15 | | with LEC 002; @pell
MATH-UX 122
LEC 001 | MW 12:30-13:45 | wexle | @marlowe
LEC 002 | TR 9:30-10:45 | dubre | @pell
RCT 003 | F 12:30-13:45 | | with LEC 001; @pell
RCT 004 | T 17:00-18:15 | | with LEC 001/LEC 002; @pell
CSCI-UX 2
LEC 001 | MW 9:30-10:45 | adeba | @marlowe
LEC 002 | async | adeba
LEC 003 | TR 15:30-16:45 | hirak | @fulcrum
CSCI-UX 101
LEC 001 | TR 11:00-12:15 | adeba | @fulcrum
LAB 002 | W 14:00-15:15 | | with LEC 001; @fulcrum
LAB 003 | F 14:00-15:15 | | with LEC 001; @fulcrum
CSCI-UX 230
LEC 001 | MW 12:30-13:45 | adeba | @fulcrum
LEC 002 | T 18:00-20:30 | hirak | @tanager
EXPO-UX 5
LEC 001 | TR 9:30-10:45 | trevi | @lantern
LEC 002 | MW 11:00-12:15 | trevi | @lantern
LEC 003 | TR 17:00-18:15 | castl | full; @lantern
CRWR-UX 100
LEC 001 | MW 12:30-13:45 | castl | @lantern
CRWR-UX 210
LEC 001 | T 14:00-16:30 | castl | full; @ferry
CRWR-UX 220
LEC 001 | R 14:00-16:30 | trevi | @ferry
CORE-UX 5
LEC 001 | TR 14:00-15:15 | vanho | @tanager
RCT 002 | F 9:30-10:45 | | with LEC 001; @tanager
RCT 003 | W 11:00-12:15 | | with LEC 001; @tanager
CORE-UX 8
LEC 001 | MW 15:30-16:45 | vanho | @tanager
LEC 002 | M 18:30-21:00 | | @lantern
CORE-UX 24
LEC 001 | MW 9:30-10:45 | lysan | @tanager
LAB 002 | T 16:00-18:30 odd | | with LEC 001; @fulcrum
LAB 003 | T 16:00-18:30 even | | with LEC 001; @fulcrum
CORE-UX 51
LEC 001 | TR 11:00-12:15 | okafo | @tanager
RCT 002 | W 11:00-12:15 | | with LEC 001; @tanager
RCT 003 | F 11:00-12:15 | | with LEC 001; @tanager
BIOL-UX 11
LEC 001 | TR 12:30-13:45 | lysan | @tanager
LAB 002 | M 14:00-16:30 | | with LEC 001; @fulcrum
LAB 003 | F 14:00-16:30 | | with LEC 001; @fulcrum
BIOL-UX 25
LEC 001 | MW 11:00-12:15 | renso | @tanager
ASTR-UX 1
LEC 001 | TR 18:30-19:45 | | @tanager
ARTH-UX 2
LEC 001 | MW 14:00-15:15 | garro | @assay
LEC 002 | F 12:30-15:15 | garro | @assay
ARTH-UX 110
LEC 001 | TR 11:00-12:15 | garro | @assay
MUSC-UX 100
LEC 001 | tba
PSYC-UX 1
LEC 001 | MW 12:30-13:45 | quill | @tanager
LEC 002 | TR 9:30-10:45 | renso | @tanager
RCT 003 | F 9:30-10:45 | | with LEC 001; @tanager
RCT 004 | R 8:00-9:15 | | with LEC 001; @tanager
RCT 005 | M 17:00-18:15 | | with LEC 002; @tanager
PSYC-UX 10
LEC 001 | TR 12:30-13:45 | nwosu | @pell
PSYC-UX 125
LEC 001 | TR 14:00-15:15 | quill | @tanager
PSYC-UX 232
LEC 001 | T 17:00-19:30 | quill | @tanager
SPAN-UX 1
LEC 001 | MTWR 9:30-10:20 | ibane | @lantern
LEC 002 | MTWR 12:30-13:20 | | @lantern
SPAN-UX 2
LEC 001 | MTWR 11:00-11:50 | ibane | @lantern
ASLX-UX 1
LEC 001 | TR 15:30-17:10 | | @assay
`)

const fall = sections('f27', `
ECON-UX 1
LEC 001 | MW 11:00-12:15 | halvo | @marlowe
LEC 002 | TR 9:30-10:45 | halvo | @marlowe
LEC 003 | MW 15:30-16:45 | bramm | @pell
RCT 004 | F 9:30-10:45 | | with LEC 001; @pell
RCT 005 | F 11:00-12:15 | | with LEC 002; @pell
RCT 006 | R 17:00-18:15 | | with LEC 003; @pell
ECON-UX 2
LEC 001 | TR 14:00-15:15 | oyela | @marlowe
LEC 002 | MW 9:30-10:45 | bramm | @pell
RCT 003 | F 12:30-13:45 | | with LEC 001; @pell
RCT 004 | M 17:00-18:15 | | with LEC 001/LEC 002; @pell
ECON-UX 10
LEC 001 | MW 9:30-10:45 | oyela | @marlowe
LEC 002 | TR 17:00-18:15 | oyela | @marlowe
RCT 003 | F 9:30-10:45 | | with LEC 001; @pell
RCT 004 | R 12:30-13:45 | | with LEC 001/LEC 002; @pell
ECON-UX 12
LEC 001 | TR 11:00-12:15 | halvo | @marlowe
RCT 002 | F 14:00-15:15 | | with LEC 001; @pell
ECON-UX 18
LEC 001 | MW 14:00-15:15 | zelen | @marlowe
RCT 002 | F 11:00-12:15 | | with LEC 001; @pell
ECON-UX 224
LEC 001 | TR 15:30-16:45 | achar | @pell
ECON-UX 230
LEC 001 | M 15:30-18:00 | achar | @marlowe
ECON-UX 238
LEC 001 | MW 12:30-13:45 | achar | @pell
ECON-UX 245
LEC 001 | TR 14:00-15:15 | bramm | @pell
ECON-UX 266
LEC 001 | TR 12:30-13:45 | zelen | @marlowe
LAB 002 | W 16:00-17:45 odd | | with LEC 001; @tanager
LAB 003 | W 16:00-17:45 even | | with LEC 001; @tanager
ECON-UX 351
LEC 001 | tba | achar
FINC-UX 2
LEC 001 | TR 9:30-10:45 | delma | @quimby
LEC 002 | MW 15:30-16:45 | delma | full; @quimby
LEC 003 | W 18:00-20:30 | mirza | @corbel
FINC-UX 207
LEC 001 | TR 14:00-15:15 | delma | @quimby
FINC-UX 220
LEC 001 | MW 11:00-12:15 | nakag | @corbel
FINC-UX 245
LEC 001 | T 18:00-20:30 | nakag | @corbel
FINC-UX 268
LEC 001 | R 15:30-18:00 | mirza | @quimby
ACCT-UX 1
LEC 001 | MW 8:00-9:15 | pembe | @quimby
LEC 002 | TR 11:00-12:15 | pembe | @quimby
MGMT-UX 1
LEC 001 | MW 14:00-15:15 | soria | @corbel
RCT 002 | F 9:30-10:45 | | with LEC 001; @corbel
RCT 003 | W 15:30-16:45 | | with LEC 001; @corbel
MGMT-UX 300
LEC 001 | T 9:30-12:00 | soria | @quimby
MKTG-UX 1
LEC 001 | TR 15:30-16:45 | soria | @corbel
LEC 002 | MW 11:00-12:15 | ferro | @quimby
MKTG-UX 205
LEC 001 | TR 12:30-13:45 | ferro | @corbel
MKTG-UX 215
LEC 001 | MW 14:00-15:15 | ferro | @quimby
STAT-UX 103
LEC 001 | MW 12:30-13:45 | nwosu | @quimby
LEC 002 | TR 9:30-10:45 | zelen | @corbel
INFO-UX 1
LEC 001 | MW 17:00-18:15 | nwosu | @quimby
SOIM-UX 6
LEC 001 | TR 14:00-15:15 | | @corbel
COMM-UX 100
LEC 001 | F 11:00-13:30 | ferro | @corbel
MATH-UX 121
LEC 001 | MW 9:30-10:45 | wexle | @marlowe
LEC 002 | TR 17:00-18:15 | dubre | @pell
RCT 003 | F 8:00-9:15 | | with LEC 001; @pell
RCT 004 | F 12:30-13:45 | | with LEC 002; @pell
MATH-UX 122
LEC 001 | TR 12:30-13:45 | wexle | @pell
RCT 002 | F 11:00-12:15 | | with LEC 001; @marlowe
CSCI-UX 2
LEC 001 | TR 14:00-15:15 | adeba | @fulcrum
LEC 002 | async | adeba
LEC 003 | MW 17:00-18:15 | hirak | @marlowe
CSCI-UX 101
LEC 001 | MW 11:00-12:15 | adeba | @fulcrum
LAB 002 | F 14:00-15:15 | | with LEC 001; @fulcrum
LAB 003 | M 14:00-15:15 | | with LEC 001; @fulcrum
CSCI-UX 265
LEC 001 | W 18:30-21:00 | hirak | @tanager
EXPO-UX 5
LEC 001 | MW 9:30-10:45 | trevi | @lantern
LEC 002 | TR 11:00-12:15 | trevi | @lantern
LEC 003 | TR 9:30-10:45 | castl | @ferry
CRWR-UX 100
LEC 001 | MW 12:30-13:45 | castl | @lantern
CRWR-UX 215
LEC 001 | T 14:00-16:30 | castl | @ferry
CORE-UX 5
LEC 001 | TR 12:30-13:45 | vanho | @tanager
RCT 002 | F 11:00-12:15 | | with LEC 001; @tanager
CORE-UX 20 | 2027-09-01..2028-05-08
LEC 001 | W 14:00-16:30 | okafo | @lantern
LEC 002 | R 14:00-16:30 | okafo | @lantern
CORE-UX 24
LEC 001 | TR 9:30-10:45 | lysan | @tanager
LAB 002 | M 16:00-18:30 odd | | with LEC 001; @fulcrum
LAB 003 | M 16:00-18:30 even | | with LEC 001; @fulcrum
CORE-UX 35
LEC 001 | MW 14:00-15:15 | lysan | @tanager
RCT 002 | F 9:30-10:45 | | with LEC 001; @tanager
CORE-UX 51
LEC 001 | TR 9:30-10:45 | okafo | @tanager
RCT 002 | F 12:30-13:45 | | with LEC 001; @tanager
ARTH-UX 2
LEC 001 | TR 12:30-13:45 | garro | @assay
MUSC-UX 100
LEC 001 | T 17:00-18:40 | | @assay
PSYC-UX 1
LEC 001 | MW 17:00-18:15 | quill | @tanager
LEC 002 | TR 9:30-10:45 | renso | @tanager
RCT 003 | F 9:30-10:45 | | with LEC 001/LEC 002; @tanager
PSYC-UX 10
LEC 001 | TR 14:00-15:15 | nwosu | @tanager
PSYC-UX 110
LEC 001 | MW 11:00-12:15 | renso | @tanager
PSYC-UX 210
LAB 001 | F 9:30-12:15 | renso | @fulcrum
PSYC-UX 245
LEC 001 | TR 11:00-12:15 | quill | @tanager
SPAN-UX 1
LEC 001 | MTWR 9:30-10:20 | ibane | @lantern
SPAN-UX 9 | 2027-09-01..2028-05-08
LEC 001 | W 18:00-19:50 | ibane | @lantern
JAPN-UX 1
LEC 001 | MTWR 12:30-13:20 | | @lantern
`)

const later: Term[] = [2028, 2029, 2030, 2031].flatMap((year): Term[] => [
  { id: `j${year - 2000}`, name: `January ${year}`, season: 'january', start: `${year}-01-03`, end: `${year}-01-21`, published: false },
  { id: `s${year - 2000}`, name: `Spring ${year}`, season: 'spring', start: `${year}-01-24`, end: `${year}-05-08`, published: false },
  ...(year < 2031 ? [
    { id: `su${year - 2000}`, name: `Summer ${year}`, season: 'summer', start: `${year}-05-22`, end: `${year}-08-13`, published: false },
    { id: `f${year - 2000}`, name: `Fall ${year}`, season: 'fall', start: `${year}-09-05`, end: `${year}-12-14`, published: false },
  ] satisfies Term[] : []),
])

const total: Requirement = { id: 'total', label: 'Total credits', kind: 'credits', need: 128, match: {}, shared: true, text: 'Sample rule: 128 credits to finish the degree. Any passed course adds to this, including free electives.' }
const residence: Requirement = { id: 'residence', label: 'Credits in residence', kind: 'manual', text: 'Sample rule: at least 64 credits taken at NYU, including the last 32. Transfer credit is not visible to Pathway, so confirm this in Albert.' }

const degrees: Degree[] = [
  {
    id: 'nyu-cas', name: 'Bachelor of Arts', school: 'College of Arts and Science',
    requirements: [
      total,
      { id: 'writing', label: 'College writing', kind: 'credits', need: 4, match: { dept: 'Writing' }, text: 'Sample rule: one expository writing course, best taken in your first year.' },
      { id: 'language', label: 'Language', kind: 'credits', need: 8, match: { dept: 'Languages' }, text: 'Sample rule: 8 credits in language courses. A placement test can shorten this, which only an adviser can confirm.' },
      { id: 'core', label: 'Culture and society core', kind: 'spread', groups: [TEXTS, CULTURES, SOCIAL, ARTS], each: 4, count: 4, text: 'Sample rule: 4 credits in each of these 4 areas. Courses for a major or minor may count here too.' },
      { id: 'inquiry', label: 'Scientific inquiry core', kind: 'spread', groups: [QUANT, PHYSICAL, LIFE], each: 4, count: 3, text: 'Sample rule: 4 credits in each of quantitative reasoning, physical science and life science.' },
      { id: 'gpa', label: 'Minimum GPA', kind: 'manual', text: 'Sample rule: a cumulative GPA of at least 2.0, and at least 2.0 in your major. Pathway does not calculate this, so check Albert.' },
      residence,
    ],
    combinations: [
      { label: 'One major', kinds: { major: 1 } },
      { label: 'Two majors', kinds: { major: 2 } },
      { label: 'A major and a minor', kinds: { major: 1, minor: 1 } },
      { label: 'A major and two minors', kinds: { major: 1, minor: 2 } },
    ],
    shareLimit: { courses: 2, text: 'Sample rule: at most two courses may count toward two programs at once. Core courses are not part of this limit.' },
    limits: [{ id: 'outside', label: 'Credits outside the College', outside: true, max: 16, text: 'Sample rule: at most 16 of your 128 credits may come from other NYU schools, such as Stern. Ask your adviser before going over.' }],
  },
  {
    id: 'nyu-stern', name: 'Bachelor of Science in Business', school: 'Stern School of Business',
    requirements: [
      total,
      { id: 'writing', label: 'Writing and speaking', kind: 'credits', need: 8, match: { codes: ['EXPO-UX 5', 'COMM-UX 100'] }, text: 'Sample rule: college writing and one course in professional communication.' },
      { id: 'foundation', label: 'Economics and calculus', kind: 'credits', need: 8, match: { codes: ['ECON-UX 2', 'MATH-UX 121'] }, text: 'Sample rule: introductory microeconomics and calculus one. Finish both in your first year to stay on pace.' },
      { id: 'statistics', label: 'Statistics', kind: 'credits', need: 4, match: { codes: ['STAT-UX 103', 'ECON-UX 18'] }, text: 'Sample rule: one statistics course, either the business or the economics version.' },
      { id: 'business', label: 'Business core', kind: 'credits', need: 16, match: { codes: ['ACCT-UX 1', 'FINC-UX 2', 'MGMT-UX 1', 'MKTG-UX 1', 'INFO-UX 1'] }, text: 'Sample rule: 4 of these 5: accounting, finance, management, marketing and information systems.' },
      { id: 'impact', label: 'Business and society', kind: 'credits', need: 4, match: { codes: ['SOIM-UX 6'] }, text: 'Sample rule: one discussion course on the public role of business.' },
      { id: 'global', label: 'Global economy', kind: 'credits', need: 4, match: { codes: ['ECON-UX 1', 'ECON-UX 238'] }, text: 'Sample rule: one course that looks at economies as a whole or across borders.' },
      { id: 'capstone', label: 'Strategy capstone', kind: 'credits', need: 4, match: { codes: ['MGMT-UX 300'] }, text: 'Sample rule: the strategy capstone in your final year, after the business core.' },
      { id: 'core', label: 'Liberal arts core', kind: 'spread', groups: [TEXTS, CULTURES, ARTS, SOCIAL, PHYSICAL, LIFE], each: 4, count: 3, text: 'Sample rule: 4 credits in 3 of these 6 areas. This is lighter than the College core and has no language requirement.' },
      { id: 'liberal', label: 'Liberal arts electives', kind: 'credits', need: 16, match: { school: 'nyu-cas' }, text: 'Sample rule: 16 more credits taught by the College of Arts and Science, on any subject.' },
      { id: 'gpa', label: 'Minimum GPA', kind: 'manual', text: 'Sample rule: a cumulative GPA of at least 2.0, and at least 2.0 in business courses. Pathway does not calculate this, so check Albert.' },
      residence,
    ],
    combinations: [
      { label: 'One concentration', kinds: { concentration: 1 } },
      { label: 'Two concentrations', kinds: { concentration: 2 } },
      { label: 'A concentration and a minor', kinds: { concentration: 1, minor: 1 } },
      { label: 'Two concentrations and a minor', kinds: { concentration: 2, minor: 1 } },
    ],
    limits: [{ id: 'department', label: 'Credits in one department', perDept: true, max: 36, text: 'Sample rule: at most 36 credits from any one department may count toward the degree.' }],
  },
]

const CAS_ONLY = ['nyu-cas']
const STERN_ONLY = ['nyu-stern']
const EITHER = ['nyu-cas', 'nyu-stern']

const attempts: Attempt[] = [
  { code: 'ECON-UX 2', grade: 'A-', status: 'done', term: 'Fall 2025' },
  { code: 'MATH-UX 121', grade: 'B', status: 'done', term: 'Fall 2025' },
  { code: 'EXPO-UX 5', grade: 'A-', status: 'done', term: 'Fall 2025' },
  { code: 'PSYC-UX 1', grade: 'B+', status: 'done', term: 'Fall 2025' },
  { code: 'MUSC-UX 100', grade: 'A', status: 'done', term: 'January 2026' },
  { code: 'ECON-UX 1', grade: 'B+', status: 'done', term: 'Spring 2026' },
  { code: 'CSCI-UX 2', grade: 'A', status: 'done', term: 'Spring 2026' },
  { code: 'CORE-UX 51', grade: 'A-', status: 'done', term: 'Spring 2026' },
  { code: 'ACCT-UX 1', grade: 'B+', status: 'done', term: 'Spring 2026' },
  { code: 'ECON-UX 18', grade: 'B', status: 'done', term: 'Fall 2026' },
  { code: 'ECON-UX 12', grade: 'B-', status: 'done', term: 'Fall 2026' },
  // Both run all year, so they are still open in late December.
  { code: 'CORE-UX 20', status: 'now', term: 'Fall 2026' },
  { code: 'SPAN-UX 9', status: 'now', term: 'Fall 2026' },
]

export const nyu: University = {
  id: 'nyu', name: 'New York University', short: 'NYU', city: 'New York',
  registrar: { name: 'Albert', url: 'https://albert.nyu.edu/' },
  links: {
    catalogue: { name: 'NYU Bulletins', url: 'https://bulletins.nyu.edu/' },
    sections: { name: 'NYU Class Search', url: 'https://bulletins.nyu.edu/class-search/' },
    audit: { name: 'Degree progress in Albert', url: 'https://www.nyu.edu/albert' },
  },
  timeZone: 'America/New_York',
  creditStep: '1', load: { usual: 16, max: 18, summerMax: 8 },
  letters: ['F', 'D', 'D+', 'C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A'], pass: 'D',
  gradeHint: 'Use a letter grade, such as B+.', groupLabel: 'Core area',
  source: 'Synthetic sample data, not from the university', dataAsOf: '2026-12-15',
  terms: [
    { id: 's27', name: 'Spring 2027', season: 'spring', start: '2027-01-25', end: '2027-05-10', published: true },
    { id: 'su27', name: 'Summer 2027', season: 'summer', start: '2027-05-24', end: '2027-08-14', published: false },
    { id: 'f27', name: 'Fall 2027', season: 'fall', start: '2027-09-01', end: '2027-12-14', published: true },
    ...later,
  ],
  degrees, courses, instructors, reviews,
  // Made-up class numbers, one per section.
  sections: [...spring, ...fall].map((s, i) => ({ ...s, officialId: String(10203 + i * 17) })),
  places: [
    { id: 'marlowe', name: 'Marlowe Hall', area: 'The Square' },
    { id: 'pell', name: 'Pell House', area: 'The Square' },
    { id: 'quimby', name: 'Quimby Building', area: 'The Square' },
    { id: 'corbel', name: 'Corbel Hall', area: 'The Square' },
    { id: 'tanager', name: 'Tanager Tower', area: 'Uptown' },
    { id: 'lantern', name: 'Lantern Center', area: 'East side' },
    { id: 'assay', name: 'Old Assay Building', area: 'East side' },
    { id: 'fulcrum', name: 'Fulcrum Labs', area: 'Brooklyn' },
    { id: 'ferry', name: 'Ferry Street Studios', area: 'Brooklyn' },
  ],
  walk: {
    'Brooklyn|East side': 40, 'Brooklyn|The Square': 35, 'Brooklyn|Uptown': 45,
    'East side|The Square': 12, 'East side|Uptown': 20, 'The Square|Uptown': 14,
  },
  walkWithin: 6,
  programs: [
    {
      id: 'nyu-economics', name: 'Economics major', kind: 'major', schools: CAS_ONLY,
      requirements: [
        { id: 'intro', label: 'Introductory economics', kind: 'credits', need: 8, match: { codes: ['ECON-UX 1', 'ECON-UX 2'] }, text: 'Sample rule: both introductory economics courses, in either order.' },
        { id: 'methods', label: 'Calculus and statistics', kind: 'credits', need: 8, match: { codes: ['MATH-UX 121', 'ECON-UX 18', 'STAT-UX 103'] }, text: 'Sample rule: calculus one and one statistics course.' },
        { id: 'theory', label: 'Intermediate theory', kind: 'credits', need: 8, match: { codes: ['ECON-UX 10', 'ECON-UX 11', 'ECON-UX 12'] }, text: 'Sample rule: intermediate macroeconomics and one version of intermediate microeconomics.' },
        { id: 'electives', label: 'Economics electives', kind: 'credits', need: 12, match: { dept: 'Economics', minLevel: 200 }, text: 'Sample rule: 12 credits in economics courses numbered 200 or higher.' },
        { id: 'standing', label: 'Grades in the major', kind: 'manual', text: 'Sample rule: a grade of C or higher in every course counted toward the major. Compare your transcript with this list.' },
      ],
    },
    {
      id: 'nyu-psychology', name: 'Psychology major', kind: 'major', schools: CAS_ONLY,
      requirements: [
        { id: 'intro', label: 'Introduction to psychology', kind: 'credits', need: 4, match: { codes: ['PSYC-UX 1'] }, text: 'Sample rule: the introductory course, before anything else in the major.' },
        { id: 'statistics', label: 'Statistics', kind: 'credits', need: 4, match: { codes: ['PSYC-UX 10', 'ECON-UX 18', 'STAT-UX 103'] }, text: 'Sample rule: one statistics course from any of these three departments.' },
        { id: 'mind', label: 'Mind and brain', kind: 'credits', need: 8, match: { codes: ['PSYC-UX 110', 'BIOL-UX 25'] }, text: 'Sample rule: cognition, plus the biology of behavior.' },
        { id: 'social', label: 'Social foundations', kind: 'credits', need: 4, match: { codes: ['PSYC-UX 125'] }, text: 'Sample rule: social psychology.' },
        { id: 'lab', label: 'Research laboratory', kind: 'credits', need: 4, match: { codes: ['PSYC-UX 210'] }, text: 'Sample rule: one laboratory course. Places need approval, so plan a year ahead.' },
        { id: 'electives', label: 'Advanced electives', kind: 'credits', need: 8, match: { codes: ['PSYC-UX 232', 'PSYC-UX 245', 'ECON-UX 245', 'CSCI-UX 265'] }, text: 'Sample rule: 8 credits from this list, which includes two related courses outside psychology.' },
        { id: 'standing', label: 'Grades in the major', kind: 'manual', text: 'Sample rule: a grade of C or higher in every course counted toward the major. Compare your transcript with this list.' },
      ],
    },
    {
      id: 'nyu-computer-science', name: 'Computer science minor', kind: 'minor', schools: EITHER,
      requirements: [
        { id: 'intro', label: 'Introduction to programming', kind: 'credits', need: 4, match: { codes: ['CSCI-UX 2'] }, text: 'Sample rule: the introductory programming course.' },
        { id: 'structures', label: 'Data structures', kind: 'credits', need: 4, match: { codes: ['CSCI-UX 101'] }, text: 'Sample rule: data structures. A placement test covers the prerequisite, not this course.' },
        { id: 'electives', label: 'Applied electives', kind: 'credits', need: 8, match: { codes: ['CSCI-UX 230', 'CSCI-UX 265', 'ECON-UX 266', 'MKTG-UX 230'] }, text: 'Sample rule: 8 credits in applied computing, which may include one data course from another department.' },
      ],
    },
    {
      id: 'nyu-economics-minor', name: 'Economics minor', kind: 'minor', schools: EITHER,
      requirements: [
        { id: 'intro', label: 'Introductory economics', kind: 'credits', need: 8, match: { codes: ['ECON-UX 1', 'ECON-UX 2'] }, text: 'Sample rule: both introductory economics courses.' },
        { id: 'theory', label: 'One theory course', kind: 'credits', need: 4, match: { codes: ['ECON-UX 10', 'ECON-UX 11', 'ECON-UX 12'] }, text: 'Sample rule: one intermediate course, in either micro or macro.' },
        { id: 'electives', label: 'Economics elective', kind: 'credits', need: 4, match: { dept: 'Economics', minLevel: 200 }, text: 'Sample rule: 4 credits in economics courses numbered 200 or higher.' },
      ],
    },
    {
      id: 'nyu-business-studies', name: 'Business studies minor', kind: 'minor', schools: CAS_ONLY,
      requirements: [
        { id: 'accounting', label: 'Accounting', kind: 'credits', need: 4, match: { codes: ['ACCT-UX 1'] }, text: 'Sample rule: financial accounting, open to College students without a hold.' },
        { id: 'practice', label: 'People and markets', kind: 'credits', need: 4, match: { codes: ['MGMT-UX 1', 'MKTG-UX 1', 'SOIM-UX 6'] }, text: 'Sample rule: one of management, marketing, or business and its publics.' },
        { id: 'electives', label: 'Business electives', kind: 'credits', need: 6, match: { school: 'nyu-stern', minLevel: 200 }, text: 'Sample rule: 6 Stern credits numbered 200 or higher. Some of these courses hold seats for Stern students, so keep a second choice.' },
        { id: 'declare', label: 'Declare the minor', kind: 'manual', text: 'Sample rule: declare this minor with both schools before your sixth term. Pathway cannot see declarations.' },
      ],
    },
    {
      id: 'nyu-creative-writing', name: 'Creative writing minor', kind: 'minor', schools: EITHER,
      requirements: [
        { id: 'craft', label: 'Craft', kind: 'credits', need: 4, match: { codes: ['CRWR-UX 100'] }, text: 'Sample rule: the introductory craft course, open to everyone.' },
        { id: 'workshops', label: 'Workshops', kind: 'credits', need: 8, match: { dept: 'Creative writing', minLevel: 200 }, text: 'Sample rule: 8 credits of workshops numbered 200 or higher, in any form.' },
        { id: 'reading', label: 'Reading as a writer', kind: 'credits', need: 4, match: { codes: ['CORE-UX 5', 'CORE-UX 8', 'CORE-UX 51'] }, text: 'Sample rule: one reading-centered core course.' },
        { id: 'portfolio', label: 'Final portfolio', kind: 'manual', text: 'Sample rule: hand in twenty revised pages in your last term. The program confirms this, not Pathway.' },
      ],
    },
    {
      id: 'nyu-finance', name: 'Finance concentration', kind: 'concentration', schools: STERN_ONLY,
      requirements: [
        { id: 'valuation', label: 'Corporate finance', kind: 'credits', need: 4, match: { codes: ['FINC-UX 207'] }, text: 'Sample rule: corporate finance, after foundations of finance.' },
        { id: 'electives', label: 'Finance electives', kind: 'credits', need: 9, match: { dept: 'Finance', minLevel: 200 }, text: 'Sample rule: 9 more credits in finance courses numbered 200 or higher.' },
        { id: 'home', label: 'Taken at Stern', kind: 'manual', text: 'Sample rule: at least half of the concentration must be taken at Stern in New York. Study away courses need an adviser to confirm.' },
      ],
    },
    {
      id: 'nyu-marketing', name: 'Marketing concentration', kind: 'concentration', schools: STERN_ONLY,
      requirements: [
        { id: 'customers', label: 'Consumer behavior', kind: 'credits', need: 4, match: { codes: ['MKTG-UX 205'] }, text: 'Sample rule: consumer behavior, after introductory marketing.' },
        { id: 'electives', label: 'Marketing electives', kind: 'credits', need: 8, match: { codes: ['MKTG-UX 215', 'MKTG-UX 230', 'PSYC-UX 125'] }, text: 'Sample rule: 8 credits from brand strategy, marketing analytics and social psychology.' },
        { id: 'home', label: 'Taken at Stern', kind: 'manual', text: 'Sample rule: at least half of the concentration must be taken at Stern in New York. Study away courses need an adviser to confirm.' },
      ],
    },
    {
      id: 'nyu-analytics', name: 'Business analytics concentration', kind: 'concentration', schools: STERN_ONLY,
      requirements: [
        { id: 'programming', label: 'Programming', kind: 'credits', need: 4, match: { codes: ['CSCI-UX 2'] }, text: 'Sample rule: introductory programming, taught by the College.' },
        { id: 'electives', label: 'Analytics electives', kind: 'credits', need: 8, match: { codes: ['MKTG-UX 230', 'CSCI-UX 230', 'ECON-UX 266', 'FINC-UX 249'] }, text: 'Sample rule: 8 credits from this list of data and modeling courses.' },
        { id: 'home', label: 'Taken at Stern', kind: 'manual', text: 'Sample rule: at least one course in this concentration must be taught by Stern. Ask an adviser to confirm your mix.' },
      ],
    },
  ],
  unsupported: ['Tisch School of the Arts', 'Tandon School of Engineering', 'Steinhardt', 'Gallatin', 'Liberal Studies', 'NYU Abu Dhabi', 'NYU Shanghai'],
  sample: {
    degree: 'nyu-cas', programs: ['nyu-economics', 'nyu-business-studies'], attempts,
    saved: ['ECON-UX 10', 'ECON-UX 238', 'ARTH-UX 2'],
    paste: attempts.map((a) => `${a.code}, ${a.grade ?? 'in progress'}, ${a.term}`).join('\n'),
  },
}
