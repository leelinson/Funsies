import type { Course, Degree, Instructor, Requirement, Rule, University } from '../domain/types'
import { sections } from './sections'
import { reviews } from './uoft-reviews'

// Everything here is invented. Designators end in X so no code can be mistaken for a real course.
const CREATIVE = 'Creative and cultural representations'
const THOUGHT = 'Thought, belief and behaviour'
const SOCIETY = 'Society and its institutions'
const LIVING = 'Living things and their environment'
const PHYSICAL = 'Physical and mathematical universes'
const BREADTH = [CREATIVE, THOUGHT, SOCIETY, LIVING, PHYSICAL]

const ARTSCI = 'uoft-artsci'
const ROTMAN = 'uoft-rotman'

const need = (course: string, min?: number): Rule => ({ course, ...(min && { min: String(min) }) })
const calculus: Rule = { any: [need('MTX133Y1'), need('MTX137Y1')] }

/** 'Midterm 30, Final exam 70' with the hours a week outside class. */
const syllabus = (from: string, low: number, high: number, parts: string): Course['syllabus'] => ({
  from, hours: [low, high],
  parts: parts.split(', ').map((p) => ({ name: p.replace(/ \d+$/, ''), weight: Number(p.split(' ').at(-1)) })),
})
const commerceFirst = {
  schools: [ROTMAN],
  text: 'Priority for Rotman Commerce students until a later date. Other students can ask for a place once that ends.',
}

const courses: Course[] = ([
  // Economics
  { code: 'ECX101H1', title: 'Principles of microeconomics', dept: 'Economics', group: SOCIETY, seasons: ['fall', 'winter', 'summer'],
    about: 'How people and firms make choices, and how prices settle in a market.', topics: ['markets', 'prices', 'consumer choice'],
    official: 'An introduction to the behaviour of households and firms. Topics include supply and demand, elasticity, costs, competition and monopoly. Students practise with short numerical problems and simple diagrams.',
    syllabus: syllabus('Fall 2025', 4, 7, 'Weekly problem sets 15, Midterm 35, Final exam 50') },
  { code: 'ECX102H1', title: 'Principles of macroeconomics', dept: 'Economics', group: SOCIETY, seasons: ['fall', 'winter', 'summer'],
    about: 'Growth, unemployment, inflation and what governments can do about them.', topics: ['growth', 'inflation', 'fiscal policy'],
    official: 'An introduction to the economy as a whole. The course covers national income, unemployment, inflation, money and the role of fiscal and monetary policy. Canadian data are used throughout.',
    syllabus: syllabus('Winter 2026', 3, 6, 'Tutorial quizzes 20, Midterm 30, Final exam 50') },
  { code: 'ECX200Y1', title: 'Microeconomic theory', dept: 'Economics', group: SOCIETY, seasons: ['fall'],
    about: 'A full-year look at consumer theory, firm behaviour and market failure.', topics: ['consumer theory', 'game theory', 'market failure'],
    official: 'A rigorous treatment of consumer and producer theory using calculus. The second half introduces strategic behaviour, externalities and asymmetric information. Problem solving is central to every assessment.',
    prereq: { all: [need('ECX101H1', 63), need('ECX102H1', 63), calculus] },
    syllabus: syllabus('Fall 2024', 7, 10, 'Problem sets 10, Three term tests 45, Final exam 45') },
  { code: 'ECX202H1', title: 'Macroeconomic theory and policy', dept: 'Economics', group: SOCIETY, seasons: ['fall', 'winter'],
    about: 'Models of output, interest rates and exchange rates, used to read current policy.', topics: ['interest rates', 'exchange rates', 'central banks'],
    official: 'Development of short-run and long-run models of the open economy. Students apply the models to recent decisions by central banks and governments.',
    prereq: { all: [need('ECX101H1'), need('ECX102H1')] },
    syllabus: syllabus('Fall 2025', 5, 8, 'Policy memo 20, Midterm 30, Final exam 50') },
  { code: 'ECX220Y1', title: 'Quantitative methods in economics', dept: 'Economics', group: PHYSICAL, seasons: ['fall'],
    about: 'Probability, estimation and regression over a full year, with economic data.', topics: ['probability', 'regression', 'data'],
    official: 'Descriptive statistics, probability, sampling, estimation and hypothesis testing, followed by simple and multiple regression. Students complete a data project using published economic series.',
    prereq: { any: [need('MTX133Y1', 60), need('MTX137Y1')] }, exclusions: ['STX220H1', 'STX255H1'],
    syllabus: syllabus('Fall 2025', 6, 9, 'Data project 20, Term tests 40, Final exam 40') },
  { code: 'ECX306H1', title: 'Labour economics', dept: 'Economics', group: SOCIETY, seasons: ['fall', 'winter'],
    about: 'Wages, hiring, unions and why pay differs between workers.', topics: ['wages', 'unions', 'inequality'],
    official: 'An analysis of labour supply, labour demand and wage determination. Attention is given to minimum wages, collective bargaining, discrimination and immigration.',
    prereq: need('ECX200Y1') },
  { code: 'ECX320H1', title: 'Economics of cities', dept: 'Economics', group: SOCIETY, seasons: ['fall', 'winter'],
    about: 'Housing, transit and why people and firms cluster together.', topics: ['housing', 'transit', 'urban policy'],
    official: 'Why cities exist, how land is priced and how people choose where to live. Applications include zoning, congestion charges and rent regulation. Each student writes a short brief on one neighbourhood.',
    prereq: { n: 2, of: [need('ECX101H1'), need('ECX102H1'), need('STX220H1'), need('ENX200H1')] },
    syllabus: syllabus('Winter 2026', 4, 6, 'Neighbourhood brief 30, Participation 10, Midterm 25, Final exam 35') },
  { code: 'ECX326H1', title: 'Environmental economics', dept: 'Economics', group: SOCIETY, seasons: ['winter'],
    about: 'Carbon pricing, shared resources and how to value a clean environment.', topics: ['climate', 'carbon pricing', 'policy'],
    official: 'Economic approaches to pollution, climate change and natural resources. Topics include externalities, tradable permits, carbon taxes and methods for valuing environmental benefits.',
    prereq: { all: [need('ECX101H1', 67), { any: [need('STX220H1'), need('ECX220Y1')] }] },
    syllabus: syllabus('Fall 2025', 4, 7, 'Policy brief 25, Group debate 15, Midterm 25, Final exam 35') },
  { code: 'ECX331H1', title: 'Behavioural economics', dept: 'Economics', group: THOUGHT, seasons: ['fall', 'winter'],
    about: 'Why real people procrastinate, overpay and stick with bad defaults.', topics: ['behaviour', 'decision making', 'experiments'],
    official: 'An examination of evidence that departs from the standard model of rational choice. Topics include reference points, self-control, fairness and nudges. Students take part in classroom experiments and discuss the results.',
    prereq: { all: [need('ECX101H1'), { any: [need('PSX100H1'), need('ECX200Y1')] }] },
    syllabus: syllabus('Winter 2026', 3, 6, 'Experiment write-ups 30, Midterm 30, Final paper 40') },
  { code: 'ECX358H1', title: 'Money, banking and credit', dept: 'Economics', group: SOCIETY, seasons: ['winter'],
    about: 'What banks actually do, where money comes from and how a crisis spreads.', topics: ['banks', 'credit', 'monetary policy', 'finance'],
    official: 'The economic role of financial intermediaries and the conduct of monetary policy. Topics include bank runs, deposit insurance, the money supply process and financial regulation.',
    prereq: need('ECX202H1') },
  { code: 'ECX374H1', title: 'Applied econometrics', dept: 'Economics', group: PHYSICAL, seasons: ['fall', 'winter'],
    about: 'Regression with real questions, messy data and short written reports.', topics: ['regression', 'causal inference', 'data'],
    official: 'Regression methods for economic research, with emphasis on causal questions. Students work in a statistics package during biweekly practicals and submit a replication exercise.',
    prereq: { all: [need('ECX101H1'), { any: [need('STX220H1', 65), need('ECX220Y1', 65)] }] },
    syllabus: syllabus('Winter 2026', 7, 11, 'Practical reports 30, Replication exercise 30, Final exam 40') },
  { code: 'ECX420H1', title: 'Research seminar in economics', dept: 'Economics', group: SOCIETY, seasons: ['winter'],
    about: 'A small seminar where each student writes and presents an original paper.', topics: ['research', 'writing', 'presentations'],
    official: 'A capstone seminar in economic research. Each participant proposes a question, gathers evidence and defends a paper before the group. Enrolment is limited.',
    prereq: { all: [{ any: [need('ECX374H1', 70), need('STX255H1', 70)] }, { manual: 'Completion of at least 9.0 credits' }] },
    permission: 'The Economics department has to approve your place in this seminar.',
    syllabus: syllabus('Winter 2025', 8, 12, 'Proposal 15, Peer comments 15, Presentation 20, Research paper 50') },
  // Mathematics and statistics
  { code: 'MTX133Y1', title: 'Calculus for commerce and economics', dept: 'Mathematics', group: PHYSICAL, seasons: ['fall'],
    about: 'Derivatives, integrals and optimization with business examples, over a full year.', topics: ['derivatives', 'integrals', 'optimization'],
    official: 'Differential and integral calculus of one variable, with an introduction to several variables. Applications are drawn from business, finance and economics.',
    exclusions: ['MTX137Y1'], syllabus: syllabus('Fall 2025', 6, 9, 'Online homework 15, Four term tests 45, Final exam 40') },
  { code: 'MTX137Y1', title: 'Calculus with proofs', dept: 'Mathematics', group: PHYSICAL, seasons: ['fall'],
    about: 'A full-year calculus course that explains why the methods work.', topics: ['proofs', 'limits', 'integrals'],
    official: 'A conceptual approach to calculus with careful definitions and proofs. Topics include limits, differentiation, integration, sequences and series. Suitable for students continuing in mathematics, statistics or computer science.',
    exclusions: ['MTX133Y1'], syllabus: syllabus('Fall 2025', 8, 12, 'Problem sets 20, Four term tests 40, Final exam 40') },
  { code: 'MTX223H1', title: 'Linear algebra', dept: 'Mathematics', group: PHYSICAL, seasons: ['fall', 'winter'],
    about: 'Vectors, matrices and linear maps, with some proofs.', topics: ['matrices', 'vectors', 'eigenvalues'],
    official: 'Systems of linear equations, matrix algebra, vector spaces, determinants and eigenvalues. Computation is balanced with short proofs.',
    prereq: { any: [need('MTX137Y1'), need('MTX133Y1', 77)] },
    syllabus: syllabus('Winter 2026', 6, 9, 'Problem sets 20, Midterm 30, Final exam 50') },
  { code: 'STX220H1', title: 'Introduction to statistics', dept: 'Statistics', group: PHYSICAL, seasons: ['fall', 'winter', 'summer'],
    about: 'Describing data, probability and the first ideas of statistical testing.', topics: ['probability', 'data', 'hypothesis tests'],
    official: 'An introduction to probability and statistical reasoning. Topics include random variables, sampling distributions, confidence intervals and tests of significance.',
    prereq: calculus, exclusions: ['ECX220Y1'],
    syllabus: syllabus('Fall 2025', 4, 7, 'Quizzes 20, Midterm 30, Final exam 50') },
  { code: 'STX247H1', title: 'Probability with applications', dept: 'Statistics', group: PHYSICAL, seasons: ['fall', 'winter'],
    about: 'Dice, queues and random walks: how to reason carefully about chance.', topics: ['probability', 'random variables', 'simulation'],
    official: 'Discrete and continuous random variables, joint distributions, conditional expectation and limit theorems. Simulation is used to check theoretical results.',
    prereq: calculus },
  { code: 'STX255H1', title: 'Statistical models', dept: 'Statistics', group: PHYSICAL, seasons: ['fall', 'winter'],
    about: 'Regression and model checking, using a statistics package every week.', topics: ['regression', 'modelling', 'data'],
    official: 'Simple and multiple linear regression, analysis of variance and model diagnostics. Weekly computing exercises form an essential part of the course.',
    prereq: need('STX220H1', 60), exclusions: ['ECX220Y1'],
    syllabus: syllabus('Winter 2026', 5, 8, 'Computing exercises 25, Case study 20, Midterm 20, Final exam 35') },
  { code: 'STX302H1', title: 'Regression analysis', dept: 'Statistics', group: PHYSICAL, seasons: ['winter'],
    about: 'The theory behind regression, and what to do when its assumptions fail.', topics: ['regression', 'theory', 'diagnostics'],
    official: 'Matrix formulation of the linear model, inference, variable selection and remedies for violated assumptions. Students complete one extended analysis with a written report.',
    prereq: { all: [need('STX255H1', 65), need('MTX223H1')] } },
  { code: 'STX314H1', title: 'Surveys and experiments', dept: 'Statistics', group: PHYSICAL, seasons: ['fall'],
    about: 'How to ask good questions, sample fairly and design a test you can trust.', topics: ['surveys', 'sampling', 'experiments'],
    official: 'Principles of survey sampling and experimental design. Topics include stratification, non-response, blocking and factorial designs. Teams run a small campus survey.',
    prereq: { any: [need('STX255H1'), need('ECX220Y1', 70), need('PSX201H1', 70)] },
    syllabus: syllabus('Fall 2025', 5, 8, 'Team survey 35, Assignments 25, Final exam 40') },
  { code: 'STX365H1', title: 'Applied Bayesian methods', dept: 'Statistics', group: PHYSICAL, seasons: ['winter'],
    about: 'Updating beliefs with data, from election forecasts to medical tests.', topics: ['bayesian', 'modelling', 'simulation'],
    official: 'Prior and posterior distributions, hierarchical models and simulation-based computation. Case studies come from medicine, sport and public policy.',
    prereq: { all: [need('STX255H1'), { any: [need('STX247H1'), need('CSX108H1', 70)] }] } },
  // Computer science
  { code: 'CSX108H1', title: 'Introduction to programming', dept: 'Computer science', group: PHYSICAL, seasons: ['fall', 'winter', 'summer'],
    about: 'Writing, testing and explaining small programs. No experience needed.', topics: ['programming', 'python', 'testing'],
    official: 'Programming in a high-level language: functions, loops, lists, files and testing. The course assumes no previous programming experience.',
    syllabus: syllabus('Fall 2026', 5, 9, 'Weekly exercises 15, Assignments 30, Midterm 15, Final exam 40') },
  { code: 'CSX148H1', title: 'Data structures', dept: 'Computer science', group: PHYSICAL, seasons: ['fall', 'winter'],
    about: 'Lists, trees and recursion, and how to pick the right structure.', topics: ['programming', 'recursion', 'trees'],
    official: 'Abstract data types and their implementation, including linked lists, stacks and trees. Recursion and object-oriented design are developed throughout.',
    prereq: need('CSX108H1', 60),
    syllabus: syllabus('Winter 2026', 7, 11, 'Labs 10, Assignments 35, Midterm 15, Final exam 40') },
  { code: 'CSX207H1', title: 'Building software in teams', dept: 'Computer science', group: PHYSICAL, seasons: ['fall', 'winter'],
    about: 'Design, version control and shipping one real project with four other people.', topics: ['software design', 'teamwork', 'version control'],
    official: 'Object-oriented design, design patterns, testing and version control. Teams of five deliver a working application in three stages.',
    prereq: need('CSX148H1', 60),
    syllabus: syllabus('Fall 2026', 8, 12, 'Team project 50, Design journal 15, Final exam 35') },
  { code: 'CSX243H1', title: 'Databases for everyone', dept: 'Computer science', group: PHYSICAL, seasons: ['winter'],
    about: 'Storing data sensibly and asking it questions, with one dataset you choose.', topics: ['databases', 'sql', 'data'],
    official: 'The relational model, query languages, schema design and data quality. Intended for students in computing as well as those who work with data in other fields.',
    prereq: need('CSX108H1'),
    syllabus: syllabus('Winter 2026', 4, 6, 'Query exercises 30, Dataset project 35, Final exam 35') },
  { code: 'CSX311H1', title: 'Introduction to machine learning', dept: 'Computer science', group: PHYSICAL, seasons: ['fall'],
    about: 'How programs learn patterns from examples, and when they get it wrong.', topics: ['machine learning', 'python', 'modelling'],
    official: 'Supervised and unsupervised learning, model selection and evaluation. Methods include nearest neighbours, linear models and neural networks. Fairness and misuse are discussed.',
    prereq: { all: [need('CSX148H1', 70), need('MTX223H1'), { any: [need('STX220H1'), need('STX247H1'), need('ECX220Y1')] }] },
    reserved: { schools: [ARTSCI], text: 'Priority for Arts & Science students until a later date. Other students can ask for a place once that ends.' } },
  // Management
  { code: 'RSX100H1', title: 'Introduction to management', dept: 'Management', group: SOCIETY, seasons: ['fall', 'winter'],
    about: 'What managers do, told through short cases from many industries.', topics: ['strategy', 'teams', 'cases'],
    official: 'An overview of organizations, strategy, operations and people. Learning is case based, and teams present a recommendation to the class at the end of term.',
    syllabus: syllabus('Fall 2025', 3, 6, 'Case notes 20, Team presentation 25, Midterm 20, Final exam 35') },
  { code: 'RSX105H1', title: 'Your money: personal finance', dept: 'Management', group: SOCIETY, seasons: ['winter', 'summer'],
    about: 'Budgets, credit cards, taxes and investing for people who never took business.', topics: ['finance', 'budgeting', 'investing', 'taxes'],
    official: 'A practical introduction to personal financial decisions. Topics include borrowing, saving, insurance, income tax and long-term investing. Not intended for students in commerce programs.',
    exclusions: ['RSX230H1'], syllabus: syllabus('Summer 2026', 2, 4, 'Online quizzes 30, Personal plan 30, Final exam 40') },
  { code: 'RSX219H1', title: 'Financial accounting', dept: 'Management', group: SOCIETY, seasons: ['fall', 'winter', 'summer'],
    about: 'How to build, read and question a set of financial statements.', topics: ['accounting', 'financial statements', 'finance'],
    official: 'The preparation and use of the balance sheet, income statement and statement of cash flows. Judgement and disclosure are discussed using published reports.',
    syllabus: syllabus('Winter 2026', 5, 8, 'Homework 10, Report analysis 20, Midterm 30, Final exam 40') },
  { code: 'RSX230H1', title: 'Financial markets', dept: 'Management', group: SOCIETY, seasons: ['fall', 'winter'],
    about: 'Stocks, bonds and the institutions that trade them.', topics: ['stocks', 'bonds', 'investing', 'finance'],
    official: 'The structure of financial markets and the valuation of basic securities. Topics include the time value of money, bond pricing, equity valuation and market efficiency.',
    prereq: { all: [need('ECX101H1'), need('RSX219H1', 60)] }, exclusions: ['RSX105H1'], reserved: commerceFirst,
    syllabus: syllabus('Fall 2026', 5, 8, 'Trading simulation 15, Midterm 35, Final exam 50') },
  { code: 'RSX250H1', title: 'Principles of marketing', dept: 'Management', group: SOCIETY, seasons: ['fall', 'winter'],
    about: 'Finding out what customers need and building an offer around it.', topics: ['customers', 'branding', 'pricing'],
    official: 'Market research, segmentation, positioning and the marketing mix. Teams prepare a launch plan for a product of their choice.',
    prereq: need('RSX100H1'),
    syllabus: syllabus('Fall 2025', 4, 6, 'Team launch plan 40, Participation 10, Midterm 20, Final exam 30') },
  { code: 'RSX332H1', title: 'Investments', dept: 'Management', group: SOCIETY, seasons: ['winter'],
    about: 'Building a portfolio, measuring risk and testing whether you beat the market.', topics: ['investing', 'portfolio', 'risk', 'finance'],
    official: 'Portfolio theory, asset pricing models and performance evaluation. Students manage a simulated portfolio and explain its results in writing.',
    prereq: { all: [need('RSX230H1', 65), { any: [need('STX220H1'), need('ECX220Y1')] }] }, reserved: commerceFirst,
    syllabus: syllabus('Winter 2026', 6, 9, 'Portfolio report 30, Midterm 30, Final exam 40') },
  { code: 'RSX333H1', title: 'Corporate finance', dept: 'Management', group: SOCIETY, seasons: ['winter'],
    about: 'How firms choose projects, raise money and pay investors back.', topics: ['valuation', 'capital', 'risk', 'finance'],
    official: 'Capital budgeting, cost of capital, capital structure and payout policy. Cases ask students to defend a valuation.',
    prereq: { all: [need('RSX230H1'), { any: [need('STX220H1'), need('ECX220Y1')] }] }, reserved: commerceFirst,
    syllabus: syllabus('Winter 2026', 6, 10, 'Case valuations 30, Midterm 30, Final exam 40') },
  { code: 'RSX361H1', title: 'People and organizations', dept: 'Management', group: THOUGHT, seasons: ['fall', 'winter'],
    about: 'Hiring, motivation and leadership, with role plays and team projects.', topics: ['leadership', 'hiring', 'motivation'],
    official: 'Individual and group behaviour in organizations. Topics include motivation, power, conflict, culture and change. Role plays are used in most weeks.',
    prereq: need('RSX100H1') },
  { code: 'RSX392H1', title: 'Competitive strategy', dept: 'Management', group: SOCIETY, seasons: ['fall', 'winter'],
    about: 'Why some firms keep winning, and how rivals respond.', topics: ['strategy', 'competition', 'cases'],
    official: 'Industry analysis, competitive advantage and the dynamics of rivalry. Weekly cases are discussed in depth and prepared in advance.',
    prereq: { all: [need('RSX100H1'), need('ECX101H1')] }, reserved: commerceFirst,
    syllabus: syllabus('Winter 2026', 6, 8, 'Case memos 35, Participation 20, Strategy audit 45') },
  { code: 'RSX435H1', title: 'Financial risk management', dept: 'Management', group: SOCIETY, seasons: ['fall'],
    about: 'Options, futures and the art of not losing everything at once.', topics: ['derivatives', 'hedging', 'risk', 'finance'],
    official: 'The identification, measurement and hedging of financial risk. Topics include forwards, options, value at risk and lessons from well-known failures.',
    prereq: { all: [need('RSX333H1'), { any: [need('RSX332H1'), need('ECX358H1', 73)] }] }, reserved: commerceFirst },
  // Psychology and philosophy
  { code: 'PSX100H1', title: 'Introductory psychology', dept: 'Psychology', group: THOUGHT, seasons: ['fall', 'winter', 'summer'],
    about: 'A tour of memory, perception, development and mental health.', topics: ['memory', 'perception', 'behaviour'],
    official: 'A survey of the scientific study of mind and behaviour. Topics include the brain, learning, memory, development, personality and disorders. Students may take part in supervised research studies.',
    syllabus: syllabus('Fall 2025', 3, 5, 'Research participation 4, Two midterms 56, Final exam 40') },
  { code: 'PSX201H1', title: 'Research methods in psychology', dept: 'Psychology', group: THOUGHT, seasons: ['winter'],
    about: 'How to turn a hunch about people into a study that holds up.', topics: ['research', 'experiments', 'data'],
    official: 'Experimental and correlational methods, measurement, ethics and scientific writing. Small groups design and pilot one study.',
    prereq: need('PSX100H1', 65),
    syllabus: syllabus('Fall 2026', 5, 7, 'Group study 35, Lab reports 25, Final exam 40') },
  { code: 'PSX240H1', title: 'Social psychology', dept: 'Psychology', group: THOUGHT, seasons: ['fall', 'winter'],
    about: 'How other people shape what we think, feel and do.', topics: ['groups', 'persuasion', 'behaviour'],
    official: 'Theory and research on attitudes, conformity, prejudice, attraction and helping. Classic studies are reread in the light of later evidence.',
    prereq: need('PSX100H1'),
    syllabus: syllabus('Winter 2026', 4, 6, 'Reaction papers 20, Midterm 35, Final exam 45') },
  { code: 'PSX270H1', title: 'Cognition', dept: 'Psychology', group: THOUGHT, seasons: ['winter'],
    about: 'Attention, memory and decisions, and the clever tricks used to study them.', topics: ['memory', 'attention', 'decision making'],
    official: 'An introduction to human information processing. Topics include attention, working memory, language, reasoning and expertise.',
    prereq: need('PSX100H1') },
  { code: 'PSX280H1', title: 'Brain and behaviour', dept: 'Psychology', group: LIVING, seasons: ['fall', 'winter'],
    about: 'What neurons are up to while you sleep, eat, panic and learn.', topics: ['brain', 'neurons', 'sleep'],
    official: 'The biological basis of behaviour, including neural communication, sensory systems, sleep, emotion and learning. A background in biology is helpful but not required.',
    prereq: need('PSX100H1'),
    syllabus: syllabus('Winter 2026', 5, 8, 'Weekly quizzes 25, Midterm 35, Final exam 40') },
  { code: 'PSX321H1', title: 'Child development', dept: 'Psychology', group: THOUGHT, seasons: ['winter'],
    about: 'How children learn to walk, talk, lie and make friends.', topics: ['children', 'learning', 'language'],
    official: 'Cognitive, social and emotional development from infancy to adolescence. Students observe recorded sessions and connect them to published theories.',
    prereq: { n: 2, of: [need('PSX201H1'), need('PSX240H1'), need('PSX270H1'), need('PSX280H1')] } },
  { code: 'PSX341H1', title: 'Understanding mental health', dept: 'Psychology', group: THOUGHT, seasons: ['fall'],
    about: 'What we know about common disorders, treatment and stigma.', topics: ['mental health', 'treatment', 'stigma'],
    official: 'The classification, causes and treatment of psychological disorders. Cultural and historical views of mental health are considered alongside current evidence.',
    prereq: { all: [need('PSX100H1', 67), { any: [need('PSX240H1'), need('PSX280H1')] }] },
    syllabus: syllabus('Fall 2025', 4, 7, 'Case analysis 30, Midterm 30, Final exam 40') },
  { code: 'PSX415H1', title: 'Seminar: habits and change', dept: 'Psychology', group: THOUGHT, seasons: ['fall'],
    about: 'A small group reads new studies on habits and tries one out in daily life.', topics: ['habits', 'research', 'presentations'],
    official: 'An advanced seminar on habit formation and behaviour change. Participants lead one discussion and write a critical review.',
    prereq: { all: [need('PSX201H1', 70), { manual: '1.0 credit in Psychology at the 300 level' }] },
    permission: 'The Psychology department has to approve your place in this seminar.' },
  { code: 'PLX101H1', title: 'Introduction to philosophy', dept: 'Philosophy', group: THOUGHT, seasons: ['fall', 'winter'],
    about: 'Classic questions about knowledge, minds and how to live.', topics: ['ethics', 'knowledge', 'arguments'],
    official: 'An introduction to philosophical problems and methods through short classical and contemporary texts. Students learn to reconstruct and criticize arguments.',
    syllabus: syllabus('Winter 2026', 4, 6, 'Two essays 50, Tutorial participation 15, Final exam 35') },
  { code: 'PLX275H1', title: 'Ethics in practice', dept: 'Philosophy', group: THOUGHT, seasons: ['winter'],
    about: 'Lying, eating animals, helping strangers: what do we owe each other?', topics: ['ethics', 'arguments', 'justice'],
    official: 'Applied moral philosophy for students from any discipline. Each week pairs a practical dilemma with a theoretical text. No previous philosophy is assumed.',
    syllabus: syllabus('Winter 2025', 4, 7, 'Position papers 45, Debate 15, Take-home exam 40') },
  // Life, environment and sky
  { code: 'BIX115H1', title: 'Food, nutrition and you', dept: 'Biology', group: LIVING, seasons: ['fall', 'winter'],
    about: 'What food does in your body, and how to read a health headline.', topics: ['nutrition', 'health', 'food'],
    official: 'The science of nutrients, digestion and energy balance for students outside the life sciences. Popular claims about diet are tested against published evidence.',
    syllabus: syllabus('Fall 2025', 2, 4, 'Food diary project 25, Midterm 30, Final exam 45') },
  { code: 'BIX150H1', title: 'Organisms in their environment', dept: 'Biology', group: LIVING, seasons: ['fall', 'winter'],
    about: 'Ecology and evolution, with a lab every second week.', topics: ['ecology', 'evolution', 'lab work'],
    official: 'Principles of ecology and evolutionary biology, illustrated with plants, animals and microbes. Practicals meet in alternate weeks and include one outdoor exercise.',
    syllabus: syllabus('Winter 2026', 5, 8, 'Lab reports 30, Midterm 25, Final exam 45') },
  { code: 'BIX220H1', title: 'Field ecology', dept: 'Biology', group: LIVING, seasons: ['fall'],
    about: 'Counting, trapping and mapping living things in the ravines, rain or shine.', topics: ['ecology', 'field work', 'biodiversity'],
    official: 'Sampling methods and data analysis for ecological field studies. Practicals take place outdoors for most of the term. Suitable clothing is required.',
    prereq: need('BIX150H1') },
  { code: 'ENX200H1', title: 'Our changing environment', dept: 'Environment', group: LIVING, seasons: ['fall', 'winter'],
    about: 'Climate, water and biodiversity for students from any field.', topics: ['climate', 'water', 'biodiversity'],
    official: 'A survey of the scientific basis of major environmental problems. Topics include the climate system, freshwater, species loss and waste. No science background is assumed.',
    syllabus: syllabus('Fall 2025', 3, 5, 'Data stories 30, Midterm 30, Final exam 40') },
  { code: 'ENX222H1', title: 'Sustainable cities', dept: 'Environment', group: SOCIETY, seasons: ['winter'],
    about: 'Bike lanes, green roofs and who gets to decide what a city looks like.', topics: ['cities', 'transit', 'urban policy'],
    official: 'Planning, infrastructure and politics of urban sustainability. Students audit one local street and propose a change to it.' },
  { code: 'ENX307H1', title: 'Environmental policy', dept: 'Environment', group: SOCIETY, seasons: ['winter'],
    about: 'How environmental laws get written, watered down and enforced.', topics: ['policy', 'law', 'climate'],
    official: 'Policy instruments, regulation and environmental assessment in Canada and abroad. Teams simulate a public hearing.',
    prereq: { any: [need('ENX200H1'), need('ENX222H1'), need('ECX326H1')] },
    syllabus: syllabus('Winter 2026', 5, 7, 'Hearing simulation 30, Policy paper 40, Reading responses 30') },
  { code: 'ENX335H1', title: 'Rivers, lakes and people', dept: 'Environment', group: LIVING, seasons: ['summer'],
    about: 'A summer course on freshwater, with two day trips to take samples.', topics: ['water', 'field work', 'ecology'],
    official: 'The ecology and management of fresh water. Field days introduce sampling for water quality. Topics include drinking water, invasive species and shoreline development.',
    prereq: { any: [need('ENX200H1'), need('BIX150H1')] } },
  { code: 'ASX101H1', title: 'The sky tonight', dept: 'Astronomy', group: PHYSICAL, seasons: ['fall', 'winter'],
    about: 'Planets, stars and black holes with almost no math.', topics: ['planets', 'stars', 'telescopes'],
    official: 'A descriptive introduction to astronomy for students outside the sciences. Topics include the solar system, stellar life cycles, galaxies and the search for life. One evening of observing is offered, weather permitting.',
    syllabus: syllabus('Fall 2026', 2, 4, 'Observing log 20, Online quizzes 30, Final exam 50') },
  // Humanities
  { code: 'EGX140H1', title: 'Reading contemporary fiction', dept: 'English', group: CREATIVE, seasons: ['fall', 'winter'],
    about: 'Recent novels and stories, with practice in close reading.', topics: ['novels', 'essays', 'writing'],
    official: 'An introduction to literary study through fiction published in this century. Emphasis falls on close reading and the short critical essay.',
    syllabus: syllabus('Winter 2026', 5, 7, 'Close reading 20, Two essays 50, Final exam 30') },
  { code: 'EGX215H1', title: 'Writing short stories', dept: 'English', group: CREATIVE, seasons: ['fall'],
    about: 'Write three stories, read each other kindly and learn to cut your best line.', topics: ['writing', 'fiction', 'workshop'],
    official: 'A workshop in the craft of short fiction. Students draft, exchange and revise three stories and keep a reading notebook. No portfolio is required.',
    syllabus: syllabus('Fall 2025', 4, 7, 'Three stories 60, Peer critique 20, Reading notebook 20') },
  { code: 'EGX250H1', title: 'Comics and graphic novels', dept: 'English', group: CREATIVE, seasons: ['winter'],
    about: 'How pictures and words tell a story together, from newspaper strips to memoir.', topics: ['comics', 'graphic novels', 'visual culture'],
    official: 'A study of sequential art as literature. Readings include memoir, reportage and adventure. Students may substitute a short comic for one essay.' },
  { code: 'EGX331H1', title: 'Life writing workshop', dept: 'English', group: CREATIVE, seasons: ['winter'],
    about: 'Memoir, letters and personal essays, written and revised in a small group.', topics: ['memoir', 'writing', 'workshop'],
    official: 'An advanced workshop in autobiographical prose. Participants complete one sustained piece through several drafts.',
    prereq: { all: [{ any: [need('EGX140H1', 70), need('EGX215H1', 70), need('EGX250H1', 70)] }, { manual: 'A writing sample of about five pages' }] },
    permission: 'The instructor reads your writing sample before you get a place.',
    syllabus: syllabus('Winter 2026', 6, 9, 'Drafts 30, Workshop letters 20, Final portfolio 50') },
  { code: 'FAX101H1', title: 'Looking at visual art', dept: 'Art history', group: CREATIVE, seasons: ['fall', 'winter'],
    about: 'How to look closely at paintings, buildings and film.', topics: ['painting', 'architecture', 'film'],
    official: 'An introduction to visual analysis across media and periods. Two gallery visits replace lectures during the term.' },
  { code: 'LNX100Y1', title: 'Spanish for beginners', dept: 'Languages', group: CREATIVE, seasons: ['fall'],
    about: 'Speaking, reading and writing from the first class, over a full year.', topics: ['spanish', 'language', 'conversation'],
    official: 'An intensive introduction to Spanish for students with no knowledge of the language. All four skills are practised, with emphasis on conversation. Regular attendance is essential.',
    syllabus: syllabus('Fall 2025', 5, 7, 'Attendance and speaking 25, Quizzes 25, Compositions 20, Final exam 30') },
  { code: 'HIX103H1', title: 'Ten cities that changed the world', dept: 'History', group: CREATIVE, seasons: ['winter'],
    about: 'One city a week, from Uruk to Lagos, and the ideas that came out of each.', topics: ['cities', 'empires', 'culture'],
    official: 'A thematic introduction to world history through urban life. Maps, art and travel writing serve as sources. No background in history is assumed.' },
  { code: 'HIX241H1', title: 'Canada since 1867', dept: 'History', group: SOCIETY, seasons: ['fall'],
    about: 'Politics, migration and everyday life from Confederation to now.', topics: ['canada', 'politics', 'migration'],
    official: 'A survey of Canadian history since Confederation. Topics include Indigenous policy, immigration, war, regionalism and social movements. Primary sources are discussed in tutorial.',
    syllabus: syllabus('Fall 2025', 4, 7, 'Source analysis 20, Research essay 35, Tutorial participation 10, Final exam 35') },
] satisfies Omit<Course, 'credits' | 'level' | 'school'>[]).map((c) => ({
  ...c, credits: c.code[6] === 'Y' ? 1 : 0.5, level: Number(c.code[3]) * 100, school: c.dept === 'Management' ? ROTMAN : ARTSCI,
}))

const instructors: Instructor[] = [
  { id: 'varga', name: 'Odalys Vargason', title: 'Associate professor, teaching stream', dept: 'Economics',
    taught: { ECX101H1: ['Fall 2024', 'Fall 2025', 'Winter 2026', 'Fall 2026'], ECX200Y1: ['Fall 2024'], ECX331H1: ['Winter 2026'] } },
  { id: 'birch', name: 'Tobiah Birchmoor', title: 'Professor', dept: 'Economics',
    taught: { ECX102H1: ['Winter 2025', 'Winter 2026'], ECX202H1: ['Fall 2025', 'Fall 2026'] } },
  { id: 'imran', name: 'Safiya Imranov', title: 'Associate professor', dept: 'Economics',
    taught: { ECX306H1: ['Fall 2026'], ECX320H1: ['Winter 2025', 'Winter 2026'], ECX326H1: ['Fall 2025'] } },
  { id: 'lindq', name: 'Per Lindqvale', title: 'Professor', dept: 'Economics',
    taught: { ECX220Y1: ['Fall 2025'], ECX374H1: ['Winter 2026', 'Fall 2026'], ECX420H1: ['Winter 2025'] } },
  { id: 'okafo', name: 'Chidera Okaforde', title: 'Assistant professor', dept: 'Economics', taught: { ECX101H1: ['Fall 2025', 'Fall 2026'], ECX200Y1: ['Fall 2025'] } },
  { id: 'osei', name: 'Abenaa Oseiwick', title: 'Associate professor, teaching stream', dept: 'Mathematics',
    taught: { MTX133Y1: ['Fall 2024', 'Fall 2025'], MTX223H1: ['Winter 2026'] } },
  { id: 'wrenn', name: 'Callum Wrenfield', title: 'Professor', dept: 'Mathematics', taught: { MTX137Y1: ['Fall 2024', 'Fall 2025'], MTX223H1: ['Winter 2025', 'Fall 2025'] } },
  { id: 'takeb', name: 'Haruki Takebourne', title: 'Associate professor', dept: 'Statistics',
    taught: { STX220H1: ['Fall 2025', 'Fall 2026'], STX255H1: ['Winter 2025', 'Winter 2026'], STX365H1: ['Winter 2026'] } },
  { id: 'parkh', name: 'Ji-woo Parkhollow', title: 'Assistant professor', dept: 'Statistics', taught: { STX220H1: ['Fall 2026'], STX247H1: ['Winter 2026'], STX314H1: ['Fall 2025'] } },
  { id: 'quill', name: 'Maren Quillfeather', title: 'Professor, teaching stream', dept: 'Computer science',
    taught: { CSX108H1: ['Fall 2025', 'Winter 2026', 'Fall 2026'], CSX148H1: ['Winter 2025'], CSX243H1: ['Winter 2026'] } },
  { id: 'sorok', name: 'Milena Sorokwood', title: 'Assistant professor', dept: 'Computer science', taught: { CSX148H1: ['Fall 2025', 'Winter 2026'], CSX207H1: ['Fall 2026'] } },
  { id: 'dasgu', name: 'Rohini Dasgrove', title: 'Associate professor', dept: 'Management',
    taught: { RSX100H1: ['Fall 2025', 'Fall 2026'], RSX250H1: ['Fall 2025'], RSX392H1: ['Winter 2026'] } },
  { id: 'fairb', name: 'Lucan Fairbrook-Ito', title: 'Professor', dept: 'Management',
    taught: { RSX219H1: ['Winter 2025', 'Winter 2026'], RSX230H1: ['Fall 2026'], RSX333H1: ['Winter 2026'] } },
  { id: 'yeung', name: 'Winnie Yeungsworth', title: 'Sessional lecturer', dept: 'Management', taught: { RSX105H1: ['Summer 2026'], RSX332H1: ['Winter 2026'] } },
  // New this year, so there is no teaching history to show.
  { id: 'nadir', name: 'Yusra Nadirkhan', title: 'Assistant professor', dept: 'Management', taught: {} },
  { id: 'mbeki', name: 'Thandi Mbekwell', title: 'Associate professor, teaching stream', dept: 'Psychology',
    taught: { PSX100H1: ['Fall 2024', 'Fall 2025', 'Fall 2026'], PSX240H1: ['Winter 2026'] } },
  { id: 'aziza', name: 'Karim Azizholt', title: 'Assistant professor', dept: 'Psychology', taught: { PSX240H1: ['Fall 2025'], PSX270H1: ['Winter 2026'] } },
  { id: 'sandh', name: 'Harleen Sandhumere', title: 'Course instructor', dept: 'Psychology', taught: { PSX201H1: ['Fall 2026'], PSX280H1: ['Winter 2026'] } },
  { id: 'corvi', name: 'Elio Corvinelli', title: 'Professor', dept: 'Philosophy', taught: { PLX101H1: ['Fall 2025', 'Winter 2026'], PLX275H1: ['Winter 2025'] } },
  { id: 'hasle', name: 'Ingrid Haslemoor', title: 'Associate professor', dept: 'Biology', taught: { BIX115H1: ['Fall 2025'], BIX150H1: ['Winter 2025', 'Winter 2026'] } },
  { id: 'tamas', name: 'Noor Tamasin', title: 'Assistant professor', dept: 'Environment', taught: { ENX200H1: ['Fall 2025', 'Fall 2026'], ENX307H1: ['Winter 2026'] } },
  { id: 'beaul', name: 'Colette Beaulanger', title: 'Associate professor', dept: 'English', taught: { EGX140H1: ['Fall 2025', 'Winter 2026'], EGX331H1: ['Winter 2026'] } },
  { id: 'ashdo', name: 'Mirabel Ashdownes', title: 'Course instructor', dept: 'English', taught: {} },
  { id: 'laurt', name: 'Baptiste Laurentin-Okoye', title: 'Sessional lecturer', dept: 'Art history', taught: { FAX101H1: ['Fall 2026'] } },
  { id: 'eskil', name: 'Freya Eskilander', title: 'Associate professor', dept: 'History', taught: { HIX103H1: ['Winter 2026'], HIX241H1: ['Fall 2025'] } },
  { id: 'moren', name: 'Joaquin Morenwood', title: 'Assistant professor, teaching stream', dept: 'Languages', taught: { LNX100Y1: ['Fall 2024', 'Fall 2025'] } },
  { id: 'solva', name: 'Ilse Solvanger', title: 'Assistant professor', dept: 'Astronomy', taught: { ASX101H1: ['Fall 2026'] } },
]

const winter = sections('w27', `
ECX101H1
LEC0101 | MW 10:00-11:30 | varga | @sable
LEC0201 | TR 13:00-14:30 | okafo | @lantern
LEC5101 | T 18:00-21:00 | birch | full; @sable
TUT0101 | F 10:00-11:00 | | @orchard
TUT0102 | F 11:00-12:00 | | full; @orchard
TUT0103 | R 17:00-18:00 | | @lantern
ECX102H1
LEC0101 | TR 10:00-11:30 | birch | @sable
LEC0201 | MW 14:00-15:30 | birch | @lantern
LEC0301 | F 9:00-12:00 | okafo | @tidewater
TUT0101 | W 16:00-17:00 | | @orchard
TUT0102 | R 15:00-16:00 | | @orchard
ECX202H1
LEC0101 | MW 11:30-13:00 | birch | @tidewater
LEC0201 | TR 16:00-17:30 | | cancelled
TUT0101 | W 16:00-17:00 | | @lantern
TUT0102 | R 16:00-17:00 | | @lantern
ECX306H1
LEC0101 | M 13:00-16:00 | okafo | @sable
ECX320H1
LEC0101 | TR 11:30-13:00 | imran | @lantern
LEC0201 | M 18:00-21:00 | imran | @sable
ECX326H1
LEC0101 | MW 13:00-14:30 | imran | @orchard
ECX331H1
LEC0101 | TR 15:00-16:30 | varga | @sable
LEC5101 | W 18:00-21:00 | okafo | @lantern
ECX358H1
LEC0101 | WF 9:30-11:00 | lindq | @lantern
ECX374H1
LEC0101 | T 14:00-16:00, R 14:00-15:00 | lindq | @lantern
PRA0101 | F 13:00-15:00 odd | | @cobalt
PRA0102 | F 13:00-15:00 even | | @cobalt
ECX420H1
LEC0101 | W 14:00-17:00 | lindq | @orchard
MTX223H1
LEC0101 | MWF 10:00-11:00 | osei | @kestrel
LEC0201 | TR 9:00-10:30 | wrenn | @kestrel
TUT0101 | T 12:00-13:00 | | @kestrel
TUT0102 | R 12:00-13:00 | | @kestrel
STX220H1
LEC0101 | MWF 9:00-10:00 | takeb | @kestrel; with TUT0101/TUT0102
LEC0201 | TR 15:00-16:30 | parkh | @cobalt; with TUT0102/TUT0103
TUT0101 | M 13:00-14:00 | | @cobalt
TUT0102 | W 13:00-14:00 | | @cobalt
TUT0103 | F 11:00-12:00 | | @kestrel
STX247H1
LEC0101 | MW 14:00-15:30 | parkh | @kestrel
STX255H1
LEC0101 | MWF 12:00-13:00 | takeb | @kestrel
LEC5101 | T 17:00-20:00 | lindq | @cobalt
TUT0101 | M 15:00-16:00 | | @cobalt
TUT0102 | R 13:00-14:00 | | @cobalt
STX302H1
LEC0101 | T 10:00-12:00, R 10:00-11:00 | parkh | @cobalt
STX365H1
LEC0101 | W 15:00-18:00 | takeb | @cobalt
CSX108H1
LEC0101 | MWF 11:00-12:00 | quill | @cobalt
LEC0201 | TR 15:30-17:00 | sorok | @kestrel
LEC9901 | async | quill
PRA0101 | T 9:00-11:00 odd | | @cobalt
PRA0102 | T 9:00-11:00 even | | @cobalt
PRA0103 | R 12:00-14:00 odd | | @cobalt
CSX148H1
LEC0101 | MWF 13:00-14:00 | quill | @cobalt
LEC0201 | TR 10:00-11:30 | sorok | full; @cobalt
PRA0101 | T 9:00-10:00 | | @cobalt
PRA0102 | R 9:00-10:00 | | @cobalt
CSX207H1
LEC0101 | MW 15:00-16:30 | sorok | @kestrel
PRA0101 | F 14:00-16:00 | | @cobalt
PRA0102 | T 13:00-15:00 | | full; @cobalt
CSX243H1
LEC0101 | TR 13:00-14:30 | quill | @thistle
RSX100H1
LEC0101 | TR 9:00-10:30 | dasgu | @rowan
LEC0201 | MW 15:00-16:30 | nadir | @rowan
TUT0101 | tba
RSX105H1
LEC0101 | R 18:00-21:00 | yeung | @juniper
LEC9901 | async | yeung | full
RSX219H1
LEC0101 | MW 9:00-10:30 | fairb | @rowan
LEC0201 | TR 14:30-16:00 | yeung | full; @rowan
TUT0101 | F 9:00-10:00 | | @juniper
TUT0102 | M 12:00-13:00 | | @juniper
RSX230H1
LEC0101 | M 14:00-17:00 | fairb | @rowan
LEC5101 | W 18:00-21:00 | yeung | @rowan
RSX250H1
LEC0101 | W 9:00-12:00 | nadir | @juniper
LEC5101 | R 18:00-21:00 | dasgu | @rowan
RSX332H1
LEC0101 | F 10:00-13:00 | yeung | @rowan
RSX333H1
LEC0101 | T 11:00-14:00 | fairb | @rowan
RSX361H1
LEC0101 | F 13:00-16:00 | nadir | @juniper
LEC0201 | W 12:00-15:00 | dasgu | @juniper
RSX392H1
LEC0101 | T 15:00-18:00 | dasgu | @rowan
PSX100H1
LEC0101 | MWF 14:00-15:00 | mbeki | full; @tidewater
LEC0201 | TR 12:00-13:30 | sandh | @tidewater
LEC9901 | async | aziza
PSX201H1
LEC0101 | MW 10:00-11:30 | sandh | @thistle
PRA0101 | F 10:00-12:00 | | @thistle
PRA0102 | W 13:00-15:00 | | @thistle
PSX240H1
LEC0101 | TR 9:30-11:00 | mbeki | @tidewater
LEC5101 | M 17:00-20:00 | aziza | @sable
PSX270H1
LEC0101 | TR 11:00-12:30 | aziza | @tidewater
PSX280H1
LEC0101 | MW 16:00-17:30 | sandh | @kestrel
PSX321H1
LEC0101 | W 10:00-13:00 | mbeki | @orchard
PLX101H1
LEC0101 | MW 16:00-17:30 | corvi | @orchard
LEC0201 | T 13:00-16:00 | corvi | @thistle
TUT0101 | F 14:00-15:00 | | @orchard
TUT0102 | R 10:00-11:00 | | @orchard
PLX275H1
LEC0101 | MW 11:30-13:00 | corvi | @millrace
BIX115H1
LEC0101 | R 10:00-13:00 | hasle | @kestrel
LEC9901 | async
BIX150H1
LEC0101 | TR 14:00-15:30 | hasle | @kestrel
LEC0201 | MW 9:00-10:30 | hasle | @kestrel
PRA0101 | W 14:00-17:00 odd | | @kestrel
PRA0102 | W 14:00-17:00 even | | @kestrel
PRA0103 | F 9:00-12:00 odd | | @kestrel
ENX200H1
LEC0101 | R 17:00-20:00 | tamas | @tidewater
LEC0201 | MW 11:30-13:00 | tamas | @thistle
ENX222H1
LEC0101 | T 13:00-16:00 | tamas | @millrace
ENX307H1
LEC0101 | W 14:00-17:00 | tamas | @thistle
EGX140H1
LEC0101 | MW 12:00-13:30 | beaul | @millrace
LEC0201 | TR 16:30-18:00 | ashdo | @orchard
TUT0101 | F 12:00-13:00 | | @millrace; with LEC0101
TUT0102 | R 15:00-16:00 | | @orchard; with LEC0201
EGX250H1
LEC0101 | F 13:00-16:00 | ashdo | @millrace
EGX331H1
LEC0101 | T 10:00-13:00 | beaul | @millrace
FAX101H1
LEC0101 | tba | laurt
HIX103H1
LEC0101 | MW 9:00-10:30 | eskil | @orchard
ASX101H1
LEC0101 | T 19:00-21:00 | solva | @kestrel
LEC0201 | MW 13:30-15:00 | solva | @tidewater
`)

const fall = sections('f27', `
ECX101H1
LEC0101 | MW 10:00-11:30 | varga | @sable
LEC0201 | TR 10:00-11:30 | varga | @lantern
LEC0301 | MW 14:00-15:30 | okafo | @sable
LEC5101 | W 18:00-21:00 | birch | @sable
TUT0101 | F 10:00-11:00 | | @orchard
TUT0102 | F 11:00-12:00 | | @orchard
TUT0103 | T 15:00-16:00 | | @lantern
ECX102H1
LEC0101 | TR 13:00-14:30 | birch | @sable
LEC0201 | MW 9:00-10:30 | imran | @tidewater
TUT0101 | F 13:00-14:00 | | @orchard
TUT0102 | R 16:00-17:00 | | @lantern
ECX200Y1 | 2027-09-07..2028-04-07
LEC0101 | MW 11:30-13:00 | varga | @lantern
LEC0201 | TR 14:30-16:00 | okafo | @lantern
TUT0101 | F 9:00-10:00 | | @orchard
TUT0102 | F 14:00-15:00 | | @orchard
ECX202H1
LEC0101 | TR 9:00-10:30 | birch | @sable
TUT0101 | W 16:00-17:00 | | @orchard
ECX220Y1 | 2027-09-07..2028-04-07
LEC0101 | TR 11:00-12:30 | lindq | @cobalt
TUT0101 | M 16:00-17:00 | | @cobalt
TUT0102 | W 17:00-18:00 | | @cobalt
ECX306H1
LEC0101 | M 13:00-16:00 | imran | @lantern
ECX320H1
LEC0101 | T 17:00-20:00 | imran | @sable
ECX331H1
LEC0101 | F 11:00-14:00 | okafo | @lantern
ECX374H1
LEC0101 | MW 15:00-16:30 | lindq | @lantern
PRA0101 | R 9:00-11:00 odd | | @cobalt
PRA0102 | R 9:00-11:00 even | | @cobalt
MTX133Y1 | 2027-09-07..2028-04-07
LEC0101 | MWF 9:00-10:00 | osei | @kestrel
LEC0201 | MWF 13:00-14:00 | osei | @sable
LEC5101 | T 18:00-21:00 | | @kestrel
TUT0101 | R 12:00-13:00 | | @kestrel
TUT0102 | R 17:00-18:00 | | @kestrel
MTX137Y1 | 2027-09-07..2028-04-07
LEC0101 | MWF 11:00-12:00 | wrenn | @kestrel
TUT0101 | T 13:00-14:00 | | @kestrel
MTX223H1
LEC0101 | TR 14:00-15:30 | wrenn | @kestrel
LEC0201 | MW 16:00-17:30 | osei | @kestrel
STX220H1
LEC0101 | MWF 12:00-13:00 | takeb | @kestrel
LEC5101 | R 18:00-21:00 | parkh | @cobalt
TUT0101 | T 12:00-13:00 | | @cobalt
TUT0102 | W 15:00-16:00 | | @cobalt
STX247H1
LEC0101 | TR 9:00-10:30 | parkh | @kestrel
STX255H1
LEC0101 | TR 15:00-16:30 | takeb | @cobalt
TUT0101 | M 10:00-11:00 | | @cobalt
STX314H1
LEC0101 | W 13:00-16:00 | parkh | @thistle
CSX108H1
LEC0101 | MWF 10:00-11:00 | quill | @cobalt
LEC0201 | TR 17:00-18:30 | sorok | @cobalt
LEC9901 | async | quill
PRA0101 | T 14:00-16:00 odd | | @cobalt
PRA0102 | T 14:00-16:00 even | | @cobalt
CSX148H1
LEC0101 | TR 10:30-12:00 | quill | @cobalt
PRA0101 | W 13:00-14:00 | | @cobalt
CSX207H1
LEC0101 | MW 14:00-15:30 | sorok | @cobalt
PRA0101 | F 11:00-13:00 | | @cobalt
CSX311H1
LEC0101 | R 13:00-16:00 | sorok | full; @cobalt
LEC0201 | M 17:00-20:00 | quill | @cobalt
RSX100H1
LEC0101 | TR 9:00-10:30 | dasgu | @rowan
LEC0201 | M 9:00-12:00 | nadir | @rowan
TUT0101 | F 12:00-13:00 | | @juniper
RSX219H1
LEC0101 | TR 13:00-14:30 | fairb | @rowan
LEC5101 | M 18:00-21:00 | yeung | @rowan
TUT0101 | F 15:00-16:00 | | @juniper
RSX230H1
LEC0101 | W 9:00-12:00 | fairb | @rowan
RSX250H1
LEC0101 | R 14:00-17:00 | nadir | @juniper
RSX361H1
LEC0101 | tba | nadir
RSX392H1
LEC0101 | M 14:00-17:00 | dasgu | @rowan
RSX435H1
LEC0101 | T 15:00-18:00 | fairb | @rowan
PSX100H1
LEC0101 | TR 12:00-13:30 | mbeki | @tidewater
LEC9901 | async | mbeki
PSX240H1
LEC0101 | MW 14:30-16:00 | mbeki | @tidewater
LEC0201 | F 9:00-12:00 | aziza | @tidewater
PSX280H1
LEC0101 | TR 16:00-17:30 | sandh | @kestrel
PSX341H1
LEC0101 | T 13:00-16:00 | aziza | @orchard
PSX415H1
LEC0101 | W 10:00-13:00 | aziza | @thistle
PLX101H1
LEC0101 | TR 16:00-17:30 | corvi | @orchard
TUT0101 | W 12:00-13:00 | | @orchard
BIX150H1
LEC0101 | MW 16:30-18:00 | hasle | @kestrel
PRA0101 | F 9:00-12:00 odd | | @kestrel
PRA0102 | F 9:00-12:00 even | | @kestrel
BIX220H1
LEC0101 | T 10:00-12:00 | hasle | @kestrel
PRA0101 | R 13:00-17:00
ENX200H1
LEC0101 | T 9:00-12:00 | tamas | @tidewater
LEC5101 | W 18:00-21:00 | tamas | @thistle
EGX140H1
LEC0101 | TR 11:00-12:30 | beaul | @millrace
TUT0101 | F 11:00-12:00 | | @millrace
EGX215H1
LEC0101 | M 13:00-16:00 | beaul | @millrace
LEC0201 | R 9:00-12:00 | ashdo | @millrace
FAX101H1
LEC0101 | W 13:00-16:00 | laurt | @millrace
LNX100Y1 | 2027-09-07..2028-04-07
LEC0101 | MTWR 17:00-18:00 | moren | @thistle
LEC0201 | MWF 9:00-10:00 | moren | full; @thistle
HIX241H1
LEC0101 | MW 13:00-14:30 | eskil | @orchard
TUT0101 | F 14:00-15:00 | | @thistle
ASX101H1
LEC0101 | M 19:00-21:00 | solva | @kestrel
`)

const credits = (id: string, label: string, amount: number, match: { codes?: string[]; dept?: string; minLevel?: number }, text: string) =>
  ({ id, label, kind: 'credits' as const, need: amount, match, text: `Sample rule: ${text}` })
const manual = (id: string, label: string, text: string): Requirement => ({ id, label, kind: 'manual', text: `Sample rule: ${text}` })

const shared: Requirement[] = [
  { ...credits('total', 'Total credits', 20, {}, '20.0 credits to finish the degree.'), shared: true },
  { ...credits('second', 'Credits above first year', 13, { minLevel: 200 }, 'at least 13.0 credits at the 200 level or higher.'), shared: true },
  { ...credits('upper', 'Upper-level credits', 6, { minLevel: 300 }, 'at least 6.0 credits at the 300 level or higher.'), shared: true },
  {
    id: 'breadth', label: 'Breadth', kind: 'spread', groups: BREADTH, each: 1, count: 4, alt: { full: 3, half: 2 },
    text: 'Sample rule: 1.0 credit in 4 of the 5 breadth categories, or 1.0 credit in 3 categories and 0.5 in each of the other 2.',
  },
  manual('gpa', 'Minimum GPA', 'a minimum cumulative GPA applies. Check yours against your own calendar. Pathway does not calculate it.'),
]
const limits: Degree['limits'] = [
  { id: 'designator', label: 'Credits in one subject', max: 15, perDept: true, text: 'Sample rule: at most 15.0 credits with the same three-letter course code.' },
]
const shareLimit = {
  courses: 4,
  text: 'Sample rule: a mix of programs needs at least 12.0 different credits. In this sample that means at most 4 courses can count toward two programs at once.',
}

const introEconomics = credits('intro', 'First-year economics', 1, { codes: ['ECX101H1', 'ECX102H1'] }, 'both introductory economics courses.')
const fullYearCalculus = credits('calculus', 'Calculus', 1, { codes: ['MTX133Y1', 'MTX137Y1'] }, 'one full-year calculus course. Either version counts.')

export const uoft: University = {
  id: 'uoft', name: 'University of Toronto', short: 'UofT', city: 'Toronto',
  registrar: { name: 'ACORN', url: 'https://acorn.utoronto.ca/' },
  links: {
    catalogue: { name: 'Academic Calendar', url: 'https://artsci.calendar.utoronto.ca/' },
    sections: { name: 'Timetable Builder', url: 'https://ttb.utoronto.ca/' },
    audit: { name: 'Degree Explorer', url: 'https://degreeexplorer.utoronto.ca/' },
  },
  timeZone: 'America/Toronto',
  creditStep: '0.5', load: { usual: 2.5, max: 3, summerMax: 1 }, letters: null, pass: '50',
  gradeHint: 'Use a percentage, such as 78.', groupLabel: 'Breadth',
  source: 'Synthetic sample data, not from the university', dataAsOf: '2026-12-15',
  // Dates after Fall 2027 are placeholders for planning.
  terms: [
    { id: 'w27', name: 'Winter 2027', season: 'winter', start: '2027-01-11', end: '2027-04-09', published: true },
    { id: 's27', name: 'Summer 2027', season: 'summer', start: '2027-05-03', end: '2027-08-16', published: false },
    { id: 'f27', name: 'Fall 2027', season: 'fall', start: '2027-09-07', end: '2027-12-07', published: true },
    { id: 'w28', name: 'Winter 2028', season: 'winter', start: '2028-01-10', end: '2028-04-07', published: false },
    { id: 's28', name: 'Summer 2028', season: 'summer', start: '2028-05-01', end: '2028-08-14', published: false },
    { id: 'f28', name: 'Fall 2028', season: 'fall', start: '2028-09-05', end: '2028-12-05', published: false },
    { id: 'w29', name: 'Winter 2029', season: 'winter', start: '2029-01-08', end: '2029-04-06', published: false },
    { id: 's29', name: 'Summer 2029', season: 'summer', start: '2029-05-07', end: '2029-08-20', published: false },
    { id: 'f29', name: 'Fall 2029', season: 'fall', start: '2029-09-04', end: '2029-12-04', published: false },
    { id: 'w30', name: 'Winter 2030', season: 'winter', start: '2030-01-07', end: '2030-04-05', published: false },
    { id: 's30', name: 'Summer 2030', season: 'summer', start: '2030-05-06', end: '2030-08-19', published: false },
    { id: 'f30', name: 'Fall 2030', season: 'fall', start: '2030-09-03', end: '2030-12-03', published: false },
    { id: 'w31', name: 'Winter 2031', season: 'winter', start: '2031-01-06', end: '2031-04-04', published: false },
  ],
  courses, sections: [...winter, ...fall], instructors, reviews,
  places: [
    { id: 'sable', name: 'Sable Hall', area: 'Central quad' },
    { id: 'lantern', name: 'Lantern Building', area: 'Central quad' },
    { id: 'orchard', name: 'Orchard House', area: 'Central quad' },
    { id: 'rowan', name: 'Rowan Commerce Centre', area: 'North campus' },
    { id: 'juniper', name: 'Juniper Annex', area: 'North campus' },
    { id: 'cobalt', name: 'Cobalt Labs', area: 'West campus' },
    { id: 'kestrel', name: 'Kestrel Science Wing', area: 'West campus' },
    { id: 'thistle', name: 'Thistle Library', area: 'West campus' },
    { id: 'tidewater', name: 'Tidewater Theatre', area: 'South campus' },
    { id: 'millrace', name: 'Millrace Studios', area: 'South campus' },
  ],
  walkWithin: 6, endsEarly: 10,
  walk: {
    'Central quad|North campus': 13, 'Central quad|South campus': 12, 'Central quad|West campus': 11,
    'North campus|South campus': 24, 'North campus|West campus': 18, 'South campus|West campus': 16,
  },
  degrees: [
    {
      id: ARTSCI, name: 'Honours BA or BSc', school: 'Arts & Science', requirements: shared, limits, shareLimit,
      combinations: [
        { label: 'One specialist', kinds: { specialist: 1 } },
        { label: 'Two majors', kinds: { major: 2 } },
        { label: 'One major and two minors', kinds: { major: 1, minor: 2 } },
      ],
    },
    {
      id: ROTMAN, name: 'Bachelor of Commerce', school: 'Rotman Commerce', requirements: shared, limits, shareLimit,
      combinations: [
        { label: 'One specialist', kinds: { specialist: 1 } },
        { label: 'One specialist and one minor', kinds: { specialist: 1, minor: 1 } },
      ],
    },
  ],
  programs: [
    {
      id: 'uoft-economics', name: 'Economics major', kind: 'major', schools: [ARTSCI],
      requirements: [
        introEconomics, fullYearCalculus,
        credits('theory', 'Economic theory', 1.5, { codes: ['ECX200Y1', 'ECX202H1'] }, 'the full-year microeconomic theory course and macroeconomic theory.'),
        credits('methods', 'Statistics and data', 1, { codes: ['STX220H1', 'STX255H1', 'ECX220Y1', 'ECX374H1'] }, '1.0 credit in statistics or econometrics. The full-year methods course covers it alone.'),
        credits('electives', 'Upper-level economics', 2, { dept: 'Economics', minLevel: 300 }, '2.0 more economics credits at the 300 level or higher.'),
        credits('related', 'Related courses', 1, { codes: ['CSX108H1', 'HIX241H1', 'MTX223H1', 'ENX222H1', 'ENX307H1', 'RSX219H1', 'STX247H1'] }, '1.0 credit that connects economics to another field, from a short list.'),
      ],
    },
    {
      id: 'uoft-economics-specialist', name: 'Economics specialist', kind: 'specialist', schools: [ARTSCI],
      requirements: [
        introEconomics, fullYearCalculus,
        credits('theory', 'Economic theory', 1.5, { codes: ['ECX200Y1', 'ECX202H1'] }, 'the full-year microeconomic theory course and macroeconomic theory.'),
        credits('methods', 'Quantitative methods', 1.5, { codes: ['STX220H1', 'STX255H1', 'ECX220Y1', 'MTX223H1', 'STX247H1'] }, '1.5 credits in statistics, probability or linear algebra.'),
        credits('electives', 'Upper-level economics', 2.5, { dept: 'Economics', minLevel: 300 }, '2.5 economics credits at the 300 level or higher, not counting the research seminar.'),
        credits('seminar', 'Research seminar', 0.5, { codes: ['ECX420H1'] }, 'the fourth-year research seminar, which needs department approval.'),
        credits('related', 'Related courses', 2, { codes: ['CSX108H1', 'CSX148H1', 'CSX243H1', 'HIX241H1', 'ENX222H1', 'ENX307H1', 'RSX219H1', 'STX302H1', 'STX314H1'] }, '2.0 credits that connect economics to other fields.'),
      ],
    },
    {
      id: 'uoft-economics-minor', name: 'Economics minor', kind: 'minor', schools: [ARTSCI, ROTMAN],
      requirements: [
        introEconomics,
        credits('theory', 'Second-year economics', 1, { codes: ['ECX200Y1', 'ECX202H1', 'ECX220Y1'] }, '1.0 credit in theory or methods at the 200 level.'),
        credits('electives', 'Upper-level economics', 1, { dept: 'Economics', minLevel: 300 }, '1.0 economics credit at the 300 level or higher.'),
        credits('any', 'More economics or statistics', 1, { codes: ['ECX200Y1', 'ECX202H1', 'ECX320H1', 'ECX326H1', 'ECX331H1', 'ECX358H1', 'ECX374H1', 'STX220H1', 'STX255H1'] }, '1.0 more credit from economics or statistics.'),
      ],
    },
    {
      id: 'uoft-management', name: 'Management specialist', kind: 'specialist', schools: [ROTMAN],
      requirements: [
        credits('core', 'Management core', 2, { codes: ['RSX100H1', 'RSX219H1', 'RSX230H1', 'RSX250H1'] }, 'management, accounting, financial markets and marketing.'),
        { ...introEconomics, id: 'economics' }, fullYearCalculus,
        credits('methods', 'Statistics', 1, { codes: ['STX220H1', 'STX255H1', 'ECX220Y1'] }, '1.0 credit in statistics.'),
        credits('electives', 'Upper-level management', 2, { dept: 'Management', minLevel: 300 }, '2.0 management credits at the 300 level or higher.'),
        credits('related', 'Beyond management', 1.5, { codes: ['ECX200Y1', 'ECX202H1', 'ECX331H1', 'ECX358H1', 'CSX108H1', 'CSX243H1', 'PSX240H1', 'PLX275H1'] }, '1.5 credits in fields that managers draw on, such as economics, computing or ethics.'),
        manual('experience', 'Workplace experience', 'an approved internship, exchange or consulting project. Your program office confirms this one.'),
      ],
    },
    {
      id: 'uoft-statistics', name: 'Statistics major', kind: 'major', schools: [ARTSCI],
      requirements: [
        fullYearCalculus,
        credits('algebra', 'Linear algebra', 0.5, { codes: ['MTX223H1'] }, 'the half-year linear algebra course.'),
        credits('programming', 'Programming', 0.5, { codes: ['CSX108H1'] }, 'one introductory programming course.'),
        credits('core', 'Statistics core', 1.5, { codes: ['STX220H1', 'STX247H1', 'STX255H1'] }, 'introductory statistics, probability and statistical models.'),
        credits('upper-stats', 'Upper-level statistics', 1.5, { dept: 'Statistics', minLevel: 300 }, '1.5 statistics credits at the 300 level or higher.'),
        credits('applied', 'Statistics in use', 2.5, { codes: ['ECX101H1', 'ECX102H1', 'ECX320H1', 'ECX374H1', 'CSX148H1', 'CSX243H1', 'CSX311H1', 'PSX201H1', 'BIX220H1'] }, '2.5 credits in fields that use data, such as economics, computing or psychology.'),
      ],
    },
    {
      id: 'uoft-cs-minor', name: 'Computer science minor', kind: 'minor', schools: [ARTSCI, ROTMAN],
      requirements: [
        credits('programming', 'Programming foundations', 1, { codes: ['CSX108H1', 'CSX148H1'] }, 'introductory programming, then data structures.'),
        credits('core', 'Software and data', 1, { codes: ['CSX207H1', 'CSX243H1'] }, 'building software in teams and databases.'),
        credits('math', 'Math behind computing', 1, { codes: ['MTX133Y1', 'MTX137Y1', 'MTX223H1', 'STX220H1', 'STX247H1'] }, '1.0 credit in calculus, linear algebra or probability.'),
        credits('upper-cs', 'Upper-level computing', 1, { codes: ['CSX311H1', 'STX365H1', 'STX302H1', 'ECX374H1'] }, '1.0 credit at the 300 level that relies on programming.'),
      ],
    },
    {
      id: 'uoft-psychology', name: 'Psychology major', kind: 'major', schools: [ARTSCI],
      requirements: [
        credits('intro', 'Introductory psychology', 0.5, { codes: ['PSX100H1'] }, 'the introductory course, which every later course builds on.'),
        credits('methods', 'Research and statistics', 1, { codes: ['PSX201H1', 'STX220H1', 'STX255H1'] }, 'research methods plus one statistics course.'),
        credits('core', 'Second-year core', 1.5, { codes: ['PSX240H1', 'PSX270H1', 'PSX280H1'] }, 'social psychology, cognition, and brain and behaviour.'),
        credits('upper-psych', 'Upper-level psychology', 1.5, { dept: 'Psychology', minLevel: 300 }, '1.5 psychology credits at the 300 level or higher, including a seminar.'),
        credits('biology', 'Life science', 1, { codes: ['BIX115H1', 'BIX150H1', 'BIX220H1', 'ENX200H1'] }, '1.0 credit about living things.'),
        credits('related', 'Minds in other fields', 2, { codes: ['PLX101H1', 'PLX275H1', 'ECX331H1', 'RSX361H1', 'CSX108H1', 'CSX311H1', 'STX314H1', 'EGX331H1'] }, '2.0 credits that look at people from another angle.'),
        manual('hours', 'Research participation', 'a few hours as a volunteer in supervised studies. The department keeps the record.'),
      ],
    },
    {
      id: 'uoft-psychology-minor', name: 'Psychology minor', kind: 'minor', schools: [ARTSCI, ROTMAN],
      requirements: [
        credits('intro', 'Introductory psychology', 0.5, { codes: ['PSX100H1'] }, 'the introductory course.'),
        credits('core', 'Second-year psychology', 1.5, { codes: ['PSX201H1', 'PSX240H1', 'PSX270H1', 'PSX280H1'] }, '1.5 credits from the 200-level psychology courses.'),
        credits('upper-psych', 'Upper-level psychology', 1, { dept: 'Psychology', minLevel: 300 }, '1.0 psychology credit at the 300 level or higher.'),
        credits('related', 'Minds in other fields', 1, { codes: ['PLX101H1', 'PLX275H1', 'ECX331H1', 'RSX361H1'] }, '1.0 credit on people and choices from another department.'),
      ],
    },
    {
      id: 'uoft-environment-minor', name: 'Environmental studies minor', kind: 'minor', schools: [ARTSCI, ROTMAN],
      requirements: [
        credits('core', 'Environmental science', 1, { codes: ['ENX200H1', 'BIX150H1'] }, 'our changing environment plus organisms in their environment.'),
        credits('society', 'Environment and society', 1, { codes: ['ENX222H1', 'ECX320H1', 'ECX326H1', 'PLX275H1'] }, '1.0 credit on cities, prices or ethics.'),
        credits('upper-env', 'Upper-level environment', 1, { dept: 'Environment', minLevel: 300 }, '1.0 environment credit at the 300 level. One of the two courses usually runs only in summer.'),
        credits('choice', 'Environment electives', 1, { codes: ['BIX115H1', 'BIX220H1', 'ECX320H1', 'ECX326H1', 'PLX275H1', 'STX314H1', 'ASX101H1', 'HIX103H1'] }, '1.0 more credit from a list of related courses.'),
      ],
    },
    {
      id: 'uoft-english-minor', name: 'English minor', kind: 'minor', schools: [ARTSCI, ROTMAN],
      requirements: [
        credits('reading', 'Reading fiction', 0.5, { codes: ['EGX140H1'] }, 'the first-year fiction course.'),
        credits('english', 'More English', 1.5, { dept: 'English', minLevel: 200 }, '1.5 English credits at the 200 level or higher.'),
        credits('culture', 'Culture and ideas', 2, { codes: ['FAX101H1', 'LNX100Y1', 'HIX103H1', 'HIX241H1', 'PLX101H1', 'PLX275H1'] }, '2.0 credits in art, languages, history or philosophy.'),
      ],
    },
  ],
  unsupported: ['Applied Science & Engineering', 'Architecture, Landscape and Design', 'Kinesiology & Physical Education', 'Music', 'UofT Mississauga', 'UofT Scarborough'],
  sample: {
    degree: ARTSCI,
    // A major needs a second minor, so there is a program choice left to make.
    programs: ['uoft-economics', 'uoft-environment-minor'],
    attempts: [
      { code: 'ECX101H1', grade: '82', status: 'done', term: 'Fall 2025' },
      { code: 'MTX133Y1', grade: '74', status: 'done', term: 'Fall 2025' },
      { code: 'PSX100H1', grade: '80', status: 'done', term: 'Fall 2025' },
      { code: 'HIX241H1', grade: '72', status: 'done', term: 'Fall 2025' },
      { code: 'RSX100H1', grade: '81', status: 'done', term: 'Fall 2025' },
      { code: 'ECX102H1', grade: '77', status: 'done', term: 'Winter 2026' },
      { code: 'EGX140H1', grade: '76', status: 'done', term: 'Winter 2026' },
      { code: 'CSX108H1', grade: '85', status: 'done', term: 'Winter 2026' },
      { code: 'STX220H1', grade: '71', status: 'done', term: 'Fall 2026' },
      { code: 'ECX202H1', grade: '73', status: 'done', term: 'Fall 2026' },
      { code: 'ECX200Y1', status: 'now', term: 'Fall 2026' },
      { code: 'LNX100Y1', status: 'now', term: 'Fall 2026' },
    ],
    paste: `ECX101H1, 82
MTX133Y1, 74
PSX100H1, 80
HIX241H1, 72
RSX100H1, 81
ECX102H1, 77
EGX140H1, 76
CSX108H1, 85
STX220H1, 71
ECX202H1, 73
ECX200Y1, in progress
LNX100Y1, in progress`,
    saved: ['ECX320H1', 'STX255H1', 'PLX101H1'],
  },
}
