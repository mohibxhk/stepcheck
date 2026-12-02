// Synthetic sample solutions, written for this project (no real student work).
// SAMPLE_META is safe for the browser. SAMPLE_RESULTS is only imported by API routes,
// and is used as a clearly labelled offline result when the AI service is unavailable.

export const SAMPLE_META = [
  { id: 'algebra', label: 'Algebra', title: 'Linear equation', src: '/samples/algebra.svg' },
  { id: 'physics', label: 'Physics', title: 'Kinematics', src: '/samples/physics.svg' },
  { id: 'calculus', label: 'Calculus', title: 'Chain rule', src: '/samples/calculus.svg' },
];

export const SAMPLE_RESULTS = {
  algebra: {
    result: {
      isSolution: true,
      message: '',
      subject: 'Algebra',
      problem: 'Solve 5(x − 2) − 3 = 2x + 8',
      steps: [
        { text: '5x − 10 − 3 = 2x + 8', status: 'correct' },
        { text: '5x − 13 = 2x + 8', status: 'correct' },
        { text: '5x − 2x = 8 − 13', status: 'incorrect' },
        { text: '3x = −5', status: 'after_error' },
        { text: 'x = −5/3', status: 'after_error' },
      ],
      firstErrorStep: 3,
      errorType: 'sign error',
      whyWrong: 'When −13 moves to the right-hand side it becomes +13, so the right side should be 8 + 13.',
      hints: [
        'Look at step 3. What happens to the −13 when you move it to the other side of the equals sign?',
        'Moving a term across the equals sign means doing the opposite operation to both sides. Here you are adding 13 to both sides.',
        'If you add 13 to both sides, the right-hand side becomes 8 plus something, not 8 minus something.',
      ],
      correctedStep: '5x − 2x = 8 + 13',
      correctAnswer: 'x = 7',
      confidence: 'high',
    },
    acceptedFixes: ['5x-2x=8+13', '3x=21', '5x-2x=13+8', '3x=8+13'],
  },
  physics: {
    result: {
      isSolution: true,
      message: '',
      subject: 'Physics',
      problem: 'A car starts from rest and accelerates at 3 m/s² for 4 s. How far does it travel?',
      steps: [
        { text: 'u = 0, a = 3 m/s², t = 4 s', status: 'correct' },
        { text: 's = ut + ½at²', status: 'correct' },
        { text: 's = 0 + ½(3)(4)', status: 'incorrect' },
        { text: 's = 6 m', status: 'after_error' },
      ],
      firstErrorStep: 3,
      errorType: 'missed step',
      whyWrong: 'The formula uses t², so the time has to be squared: (4)² = 16, not 4.',
      hints: [
        'Compare step 3 with the formula you wrote in step 2. Did every part of the formula make it across?',
        'Check the power on t. In s = ut + ½at², the time is squared.',
        'Replace the (4) in step 3 with what t² actually equals when t = 4 s.',
      ],
      correctedStep: 's = 0 + ½(3)(4)²',
      correctAnswer: 's = 24 m',
      confidence: 'high',
    },
    acceptedFixes: ['s=0+½(3)(4)²', 's=½(3)(4)²', 's=0+½(3)(16)', 's=½(3)(16)', 's=½×3×16', 's=24', 's=24m', 's=0+½×3×16', 's=0.5(3)(16)', 's=0.5×3×16'],
  },
  calculus: {
    result: {
      isSolution: true,
      message: '',
      subject: 'Calculus',
      problem: 'Find dy/dx for y = (3x² + 1)⁴',
      steps: [
        { text: 'Let u = 3x² + 1', status: 'correct' },
        { text: 'y = u⁴ → dy/du = 4u³', status: 'correct' },
        { text: 'dy/dx = dy/du · du/dx', status: 'correct' },
        { text: 'du/dx = 3x', status: 'incorrect' },
        { text: 'dy/dx = 4(3x² + 1)³ · 3x = 12x(3x² + 1)³', status: 'after_error' },
      ],
      firstErrorStep: 4,
      errorType: 'algebra rule',
      whyWrong: 'The derivative of 3x² is 6x: bring the power 2 down and multiply it by 3.',
      hints: [
        'Your chain rule setup is right. Look closely at step 4: what is the derivative of 3x² + 1?',
        'Use the power rule on 3x²: multiply by the power, then reduce the power by one.',
        'The power 2 comes down and multiplies the 3 that is already there.',
      ],
      correctedStep: 'du/dx = 6x',
      correctAnswer: 'dy/dx = 24x(3x² + 1)³',
      confidence: 'high',
    },
    acceptedFixes: ['du/dx=6x', '6x', 'du/dx=6x+0'],
  },
};

/** Crude normaliser for the offline fix check: spacing, unicode minus, multiplication signs. */
export function normaliseMath(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[−–—]/g, '-')
    .replace(/[·*]/g, '×')
    .replace(/\^2/g, '²')
    .replace(/1\/2/g, '½');
}
