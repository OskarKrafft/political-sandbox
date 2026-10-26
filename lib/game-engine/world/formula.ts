/**
 * Formulas: the language of generated mechanics (vision 6.3; architecture
 * B.7, decided October 26: a restricted language the engine interprets, code
 * in a WASM sandbox only where formulas cannot express a mechanic).
 *
 * A formula is an expression over numbers: + − * / ^, comparisons, and, or,
 * not, and the functions min, max, clamp, abs, exp, log, sqrt, sigmoid and
 * if(condition, then, else). Names refer to values the engine supplies
 * (`self.adoption`, `p.rate`, `policy.housing`, `a.my_assumption`); which
 * names exist is the caller's decision. There are no loops, no recursion, no
 * assignment and no access to anything but the names given, and a formula
 * has at most `MAX_NODES` nodes, so evaluating it always terminates, cannot
 * reach the clock, the network or randomness, and gives the same result in
 * the browser and on the server. Truth values are 1 and 0.
 */

export type FormulaNode =
  | { kind: 'number'; value: number }
  | { kind: 'name'; name: string }
  | { kind: 'unary'; op: '-' | '!'; operand: FormulaNode }
  | { kind: 'binary'; op: BinaryOp; left: FormulaNode; right: FormulaNode }
  | { kind: 'call'; fn: FormulaFunction; args: FormulaNode[] };

type BinaryOp = '+' | '-' | '*' | '/' | '^' | '<' | '<=' | '>' | '>=' | '==' | '!=' | '&&' | '||';
export type FormulaFunction = 'min' | 'max' | 'clamp' | 'abs' | 'exp' | 'log' | 'sqrt' | 'sigmoid' | 'if';

/** The largest formula the engine accepts (nodes of the parsed expression). */
export const MAX_NODES = 120;
const MAX_LENGTH = 600;

const ARITY: Record<FormulaFunction, [number, number]> = {
  min: [2, 6], max: [2, 6], clamp: [3, 3], abs: [1, 1], exp: [1, 1], log: [1, 1], sqrt: [1, 1], sigmoid: [1, 1], if: [3, 3],
};

/** Binding strength of binary operators (higher binds tighter); `^` is right-associative. */
const PRECEDENCE: Record<BinaryOp, number> = {
  '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '^': 8,
};

export class FormulaError extends Error {}

type Token = { kind: 'number'; value: number } | { kind: 'name'; value: string } | { kind: 'op'; value: string } | { kind: 'end' };

function tokenize(source: string): Token[] {
  if (source.length > MAX_LENGTH) throw new FormulaError(`Die Formel ist länger als ${MAX_LENGTH} Zeichen.`);
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (/\s/.test(char)) { index++; continue; }
    const number = /^(\d+(\.\d+)?|\.\d+)([eE][+-]?\d+)?/.exec(source.slice(index));
    if (number) { tokens.push({ kind: 'number', value: Number(number[0]) }); index += number[0].length; continue; }
    const name = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)*/.exec(source.slice(index));
    if (name) {
      const word = name[0];
      // "and", "or", "not" as words, too.
      tokens.push(word === 'and' ? { kind: 'op', value: '&&' } : word === 'or' ? { kind: 'op', value: '||' } : word === 'not' ? { kind: 'op', value: '!' } : { kind: 'name', value: word });
      index += word.length;
      continue;
    }
    const op = ['<=', '>=', '==', '!=', '&&', '||'].find(candidate => source.startsWith(candidate, index)) ?? (/[-+*/^<>!(),]/.test(char) ? char : null);
    if (!op) throw new FormulaError(`Unbekanntes Zeichen „${char}“ in der Formel.`);
    tokens.push({ kind: 'op', value: op });
    index += op.length;
  }
  tokens.push({ kind: 'end' });
  return tokens;
}

/** Parses a formula; throws a `FormulaError` saying what is wrong. */
export function parseFormula(source: string): FormulaNode {
  const tokens = tokenize(source);
  let position = 0;
  let nodes = 0;
  const node = <T extends FormulaNode>(value: T): T => {
    if (++nodes > MAX_NODES) throw new FormulaError(`Die Formel hat mehr als ${MAX_NODES} Bestandteile.`);
    return value;
  };
  const peek = () => tokens[position];
  const take = () => tokens[position++];
  const expect = (value: string) => {
    const token = take();
    if (token.kind !== 'op' || token.value !== value) throw new FormulaError(`„${value}“ erwartet.`);
  };

  const primary = (): FormulaNode => {
    const token = take();
    if (token.kind === 'number') return node({ kind: 'number', value: token.value });
    if (token.kind === 'op' && token.value === '(') { const inner = expression(0); expect(')'); return inner; }
    if (token.kind === 'op' && (token.value === '-' || token.value === '!')) return node({ kind: 'unary', op: token.value, operand: expression(7) });
    if (token.kind === 'op' && token.value === '+') return expression(7);
    if (token.kind === 'name') {
      const next = peek();
      if (next.kind === 'op' && next.value === '(') {
        if (!(token.value in ARITY)) throw new FormulaError(`Die Funktion „${token.value}“ gibt es nicht (erlaubt: ${Object.keys(ARITY).join(', ')}).`);
        take();
        const args: FormulaNode[] = [];
        if (!(peek().kind === 'op' && (peek() as { value: string }).value === ')')) {
          do args.push(expression(0)); while (peek().kind === 'op' && (peek() as { value: string }).value === ',' && take());
        }
        expect(')');
        const fn = token.value as FormulaFunction;
        const [min, max] = ARITY[fn];
        if (args.length < min || args.length > max) throw new FormulaError(`„${fn}“ braucht ${min === max ? min : `${min} bis ${max}`} Argumente.`);
        return node({ kind: 'call', fn, args });
      }
      if (token.value === 'true' || token.value === 'false') return node({ kind: 'number', value: token.value === 'true' ? 1 : 0 });
      return node({ kind: 'name', name: token.value });
    }
    throw new FormulaError('Die Formel ist unvollständig.');
  };

  const expression = (minimum: number): FormulaNode => {
    let left = primary();
    for (;;) {
      const token = peek();
      if (token.kind !== 'op' || !(token.value in PRECEDENCE)) break;
      const op = token.value as BinaryOp;
      const precedence = PRECEDENCE[op];
      if (precedence < minimum) break;
      take();
      const right = expression(op === '^' ? precedence : precedence + 1);
      left = node({ kind: 'binary', op, left, right });
    }
    return left;
  };

  const result = expression(0);
  if (peek().kind !== 'end') throw new FormulaError('Nach dem Ende der Formel folgt noch etwas.');
  return result;
}

/** The names a formula refers to. */
export function formulaNames(formula: FormulaNode, names = new Set<string>()): Set<string> {
  if (formula.kind === 'name') names.add(formula.name);
  else if (formula.kind === 'unary') formulaNames(formula.operand, names);
  else if (formula.kind === 'binary') { formulaNames(formula.left, names); formulaNames(formula.right, names); }
  else if (formula.kind === 'call') for (const arg of formula.args) formulaNames(arg, names);
  return names;
}

const truth = (value: boolean) => (value ? 1 : 0);

/**
 * Evaluates a parsed formula with the values the caller supplies. A name
 * without a value, or a result that is not a finite number (a division by
 * zero, the log of a negative number), throws.
 */
export function evaluateFormula(formula: FormulaNode, value: (name: string) => number | undefined): number {
  const run = (current: FormulaNode): number => {
    switch (current.kind) {
      case 'number': return current.value;
      case 'name': {
        const found = value(current.name);
        if (found === undefined || !Number.isFinite(found)) throw new FormulaError(`„${current.name}“ hat keinen Wert.`);
        return found;
      }
      case 'unary': { const operand = run(current.operand); return current.op === '-' ? -operand : truth(operand === 0); }
      case 'call': {
        if (current.fn === 'if') return run(current.args[0]) !== 0 ? run(current.args[1]) : run(current.args[2]);
        const args = current.args.map(run);
        switch (current.fn) {
          case 'min': return Math.min(...args);
          case 'max': return Math.max(...args);
          case 'clamp': return Math.min(Math.max(args[0], Math.min(args[1], args[2])), Math.max(args[1], args[2]));
          case 'abs': return Math.abs(args[0]);
          case 'exp': return Math.exp(Math.min(50, args[0]));
          case 'log': return Math.log(args[0]);
          case 'sqrt': return Math.sqrt(args[0]);
          case 'sigmoid': return 1 / (1 + Math.exp(-Math.max(-50, Math.min(50, args[0]))));
        }
        throw new FormulaError(`Unbekannte Funktion ${current.fn}.`);
      }
      case 'binary': {
        if (current.op === '&&') return truth(run(current.left) !== 0 && run(current.right) !== 0);
        if (current.op === '||') return truth(run(current.left) !== 0 || run(current.right) !== 0);
        const left = run(current.left);
        const right = run(current.right);
        switch (current.op) {
          case '+': return left + right;
          case '-': return left - right;
          case '*': return left * right;
          case '/': return left / right;
          case '^': return left ** right;
          case '<': return truth(left < right);
          case '<=': return truth(left <= right);
          case '>': return truth(left > right);
          case '>=': return truth(left >= right);
          case '==': return truth(Math.abs(left - right) < 1e-12);
          case '!=': return truth(Math.abs(left - right) >= 1e-12);
        }
      }
    }
    throw new FormulaError('Unbekannter Ausdruck.');
  };
  const result = run(formula);
  if (!Number.isFinite(result)) throw new FormulaError('Die Formel ergibt keinen endlichen Wert.');
  return result;
}
