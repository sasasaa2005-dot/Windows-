import React, { useEffect, useRef, useState } from 'react';
import { executeCommand } from '../../sim/cli';
import { VmState } from '../../sim/types';

interface CmdAppProps {
  vmState: VmState;
  onStateChange: (nextState: VmState, meta?: { usedCli?: boolean; isError?: boolean }) => void;
}

interface TerminalLine {
  id: string;
  kind: 'command' | 'output' | 'error' | 'system';
  text: string;
}

const QUICK_COMMANDS = [
  'help',
  'tasklist',
  'sc query',
  'ipconfig /all',
  'net user',
  'sfc /scannow',
];

export const CmdApp: React.FC<CmdAppProps> = ({ vmState, onStateChange }) => {
  const [cwd, setCwd] = useState('C:\\Users\\Admin');
  const [input, setInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 'boot-1',
      kind: 'system',
      text: 'Microsoft Windows [Версия 10.0.22631.4317]',
    },
    {
      id: 'boot-2',
      kind: 'system',
      text: 'Учебная консоль WinLab VM (Администратор). Введите help для списка команд.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines]);

  const runCommand = (raw: string) => {
    const res = executeCommand(vmState, raw, cwd);
    setCwd(res.nextCwd);

    if (res.clearScreen) {
      setLines([]);
    } else {
      const cmdLine: TerminalLine = {
        id: `cmd-${Date.now()}-${Math.random()}`,
        kind: 'command',
        text: `${cwd}> ${raw}`,
      };
      const outLines: TerminalLine[] = res.outputLines.map((text, idx) => ({
        id: `out-${Date.now()}-${idx}-${Math.random()}`,
        kind: res.isError ? 'error' : 'output',
        text,
      }));
      setLines((prev) => [...prev, cmdLine, ...outLines]);
    }

    onStateChange(res.nextState, { usedCli: true, isError: res.isError });
    setInput('');
    setHistoryIndex(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    runCommand(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const history = vmState.commandHistory;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const nextIdx =
        historyIndex === null ? history.length - 1 : Math.max(0, historyIndex - 1);
      setHistoryIndex(nextIdx);
      setInput(history[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex === null) return;
      if (historyIndex >= history.length - 1) {
        setHistoryIndex(null);
        setInput('');
      } else {
        const nextIdx = historyIndex + 1;
        setHistoryIndex(nextIdx);
        setInput(history[nextIdx]);
      }
    }
  };

  return (
    <div
      className="flex h-full flex-col bg-[#0c1118] font-mono text-xs text-slate-100"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Quick Reference Bar */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-800 bg-[#111824] px-3 py-1.5">
        <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">Быстрый ввод:</span>
        {QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              runCommand(cmd);
              inputRef.current?.focus();
            }}
            className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] text-sky-300 transition-colors hover:border-sky-500/60 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {cmd}
          </button>
        ))}
      </div>

      {/* Terminal Output */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3 leading-relaxed">
        {lines.map((line) => (
          <div
            key={line.id}
            className={`whitespace-pre-wrap break-words ${
              line.kind === 'command'
                ? 'mt-2 font-semibold text-sky-300'
                : line.kind === 'error'
                  ? 'text-rose-400'
                  : line.kind === 'system'
                    ? 'text-slate-400'
                    : 'text-slate-200'
            }`}
          >
            {line.text || '\u00A0'}
          </div>
        ))}
      </div>

      {/* Prompt Input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-800 bg-[#0e1520] px-3.5 py-2.5"
      >
        <label htmlFor="cmd-input" className="shrink-0 font-semibold text-emerald-400">
          {cwd}&gt;
        </label>
        <input
          id="cmd-input"
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          spellCheck={false}
          placeholder="Введите команду Windows (например, help)..."
          className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded bg-sky-600 px-3 py-1 text-[11px] font-sans font-medium text-white transition-colors hover:bg-sky-500 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Выполнить
        </button>
      </form>
    </div>
  );
};
