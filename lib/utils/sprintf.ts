/*! Based on sprintf.js | Copyright (c) 2007-present, Alexandru Mărășteanu <hello@alexei.ro> | 3 clause BSD license */

// Formats process image texts: an element's text is the format, the live value the argument. The app's
// renderer and the process image editor's preview both format through here, so they show the same text.

const re = {
  notType: /[^T]/,
  notPrimitive: /[^v]/,
  number: /[diefg]/,
  json: /[j]/,
  text: /^[^\x25]+/,
  modulo: /^\x25{2}/,
  placeholder: /^\x25(?:([1-9]\d*)\$|\(([^)]+)\))?(\+)?(0|'[^$])?(-)?(\d+)?(?:\.(\d+))?([b-gijostTuvxX])/,
  key: /^([a-z_][a-z_\d]*)/i,
  keyAccess: /^\.([a-z_][a-z_\d]*)/i,
  indexAccess: /^\[(\d+)\]/,
  sign: /^[+-]/,
};

interface Placeholder {
  paramNo?: string;
  keys?: string[];
  sign?: string;
  padChar?: string;
  align?: string;
  width?: string;
  precision?: string;
  type: string;
}

type ParseTree = (string | Placeholder)[];

const cache = new Map<string, ParseTree>();

/** C-style formatting: `sprintf('%.2f °C', 21.456)` gives `21.46 °C`. Throws a SyntaxError on a bad format. */
export function sprintf(format: string, ...args: any[]): string {
  return formatTree(parse(format), args);
}

/** {@link sprintf} with the arguments as an array. */
export function vsprintf(format: string, args?: any[]): string {
  return sprintf(format, ...(args ?? []));
}

function formatTree(tree: ParseTree, args: any[]): string {
  let cursor = 0;
  let output = '';
  for (const node of tree) {
    if (typeof node === 'string') {
      output += node;
      continue;
    }

    let arg: any;
    if (node.keys) {
      arg = args[cursor];
      for (const key of node.keys) {
        arg = arg[key];
      }
    } else if (node.paramNo) {
      arg = args[Number(node.paramNo) - 1];
    } else {
      arg = args[cursor++];
    }

    if (re.notType.test(node.type) && re.notPrimitive.test(node.type) && arg instanceof Function) {
      arg = arg();
    }

    let isPositive = false;
    if (re.number.test(node.type)) {
      isPositive = arg >= 0;
    }

    const precision = node.precision ? Number(node.precision) : 0;
    switch (node.type) {
      case 'b':
        arg = parseInt(arg, 10).toString(2);
        break;
      case 'c':
        arg = String.fromCharCode(parseInt(arg, 10));
        break;
      case 'd':
      case 'i':
        arg = parseInt(arg, 10);
        break;
      case 'j':
        arg = JSON.stringify(arg, null, node.width ? parseInt(node.width, 10) : 0);
        break;
      case 'e':
        arg = precision ? parseFloat(arg).toExponential(precision) : parseFloat(arg).toExponential();
        break;
      case 'f':
        arg = precision ? parseFloat(arg).toFixed(precision) : parseFloat(arg);
        break;
      case 'g':
        arg = precision ? String(Number(arg.toPrecision(precision))) : parseFloat(arg);
        break;
      case 'o':
        arg = (parseInt(arg, 10) >>> 0).toString(8);
        break;
      case 's':
        arg = String(arg);
        arg = precision ? arg.substring(0, precision) : arg;
        break;
      case 't':
        arg = String(!!arg);
        arg = precision ? arg.substring(0, precision) : arg;
        break;
      case 'T':
        arg = Object.prototype.toString.call(arg).slice(8, -1).toLowerCase();
        arg = precision ? arg.substring(0, precision) : arg;
        break;
      case 'u':
        arg = parseInt(arg, 10) >>> 0;
        break;
      case 'v':
        arg = arg.valueOf();
        arg = precision ? arg.substring(0, precision) : arg;
        break;
      case 'x':
        arg = (parseInt(arg, 10) >>> 0).toString(16);
        break;
      case 'X':
        arg = (parseInt(arg, 10) >>> 0).toString(16).toUpperCase();
        break;
    }

    if (re.json.test(node.type)) {
      output += arg;
      continue;
    }

    let sign = '';
    if (re.number.test(node.type) && (!isPositive || node.sign)) {
      sign = isPositive ? '+' : '-';
      arg = arg.toString().replace(re.sign, '');
    }
    const padChar = node.padChar ? (node.padChar === '0' ? '0' : node.padChar.charAt(1)) : ' ';
    const padLength = Number(node.width) - (sign + arg).length;
    const pad = node.width ? (padLength > 0 ? padChar.repeat(padLength) : '') : '';
    output += node.align ? sign + arg + pad : padChar === '0' ? sign + pad + arg : pad + sign + arg;
  }
  return output;
}

function parse(format: string): ParseTree {
  const cached = cache.get(format);
  if (cached) {
    return cached;
  }

  const tree: ParseTree = [];
  let rest = format;
  let argNames = 0;
  while (rest) {
    let match: RegExpExecArray | null;
    if ((match = re.text.exec(rest)) !== null) {
      tree.push(match[0]);
    } else if ((match = re.modulo.exec(rest)) !== null) {
      tree.push('%');
    } else if ((match = re.placeholder.exec(rest)) !== null) {
      let keys: string[] | undefined;
      if (match[2]) {
        argNames |= 1;
        keys = parseKeys(match[2]);
      } else {
        argNames |= 2;
      }
      if (argNames === 3) {
        throw new Error('[sprintf] mixing positional and named placeholders is not (yet) supported');
      }
      tree.push({
        paramNo: match[1],
        keys,
        sign: match[3],
        padChar: match[4],
        align: match[5],
        width: match[6],
        precision: match[7],
        type: match[8],
      });
    } else {
      throw new SyntaxError('[sprintf] unexpected placeholder');
    }
    rest = rest.substring(match[0].length);
  }

  cache.set(format, tree);
  return tree;
}

function parseKeys(field: string): string[] {
  let match = re.key.exec(field);
  if (match === null) {
    throw new SyntaxError('[sprintf] failed to parse named argument key');
  }
  const keys = [match[1]];
  while ((field = field.substring(match[0].length)) !== '') {
    match = re.keyAccess.exec(field) ?? re.indexAccess.exec(field);
    if (match === null) {
      throw new SyntaxError('[sprintf] failed to parse named argument key');
    }
    keys.push(match[1]);
  }
  return keys;
}
