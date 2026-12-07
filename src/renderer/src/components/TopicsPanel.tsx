import { useState, type FormEvent } from 'react';
import { LIMITS } from '@shared/constants';
import type { Settings, TopicItem } from '@shared/types';
import { cleanText, makeId } from '@shared/urls';
import { moveItem } from '@/lib/list';
import { ItemList, PanelHeader, SelectionBar } from './ItemList';
import { Button, INPUT_CLASS, Toggle } from './ui/controls';
import { PlusIcon, SearchIcon, WarningIcon } from './ui/icons';

interface TopicsPanelProps {
  settings: Settings;
  opening: boolean;
  onChange(change: Partial<Settings>): void;
  onOpen(): void;
}

export function TopicsPanel({ settings, opening, onChange, onOpen }: TopicsPanelProps) {
  const { topics } = settings;
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selected = topics.filter((topic) => topic.enabled).length;
  const save = (next: TopicItem[]): void => onChange({ topics: next });

  const add = (event: FormEvent): void => {
    event.preventDefault();
    const value = cleanText(text, LIMITS.maxTopicLength);
    if (!value) {
      setError('Type a topic to search for.');
      return;
    }
    if (topics.some((topic) => topic.text.toLowerCase() === value.toLowerCase())) {
      setError('That topic is already in your list.');
      return;
    }
    if (topics.length >= LIMITS.maxTopics) {
      setError(`You can keep up to ${LIMITS.maxTopics} topics. Remove one to add another.`);
      return;
    }
    save([...topics, { id: makeId('topic'), text: value, enabled: true }]);
    setText('');
    setError(null);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader
        title="Coding topics"
        description="Each selected topic opens as a Google search in its own Chrome tab."
        action={
          <Button variant="primary" size="sm" disabled={selected === 0 || opening} onClick={onOpen}>
            <SearchIcon size={14} />
            {opening ? 'Opening…' : `Search ${selected} on Google`}
          </Button>
        }
      />

      <SelectionBar
        selected={selected}
        total={topics.length}
        noun={topics.length === 1 ? 'topic' : 'topics'}
        onSelectAll={(enabled) => save(topics.map((topic) => ({ ...topic, enabled })))}
      >
        <label className="flex items-center gap-2.5 text-xs text-ink-2">
          Search when a session starts
          <Toggle
            checked={settings.openTopicsOnStart}
            onChange={(openTopicsOnStart) => onChange({ openTopicsOnStart })}
            label="Search topics when a session starts"
          />
        </label>
      </SelectionBar>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <ItemList
          rows={topics.map((topic) => ({ id: topic.id, enabled: topic.enabled, primary: topic.text }))}
          empty="No topics yet. Add one below."
          onToggle={(id, enabled) => save(topics.map((topic) => (topic.id === id ? { ...topic, enabled } : topic)))}
          onMove={(index, delta) => save(moveItem(topics, index, delta))}
          onRemove={(id) => save(topics.filter((topic) => topic.id !== id))}
        />
      </div>

      <form onSubmit={add} noValidate className="shrink-0 border-t border-line px-6 py-4">
        <div className="flex items-center gap-2">
          <input
            className={`${INPUT_CLASS} flex-1`}
            placeholder="Add a topic, e.g. TypeScript generics"
            aria-label="New coding topic"
            aria-invalid={error !== null}
            aria-describedby={error ? 'topic-error' : undefined}
            value={text}
            maxLength={LIMITS.maxTopicLength}
            onChange={(event) => {
              setText(event.target.value);
              setError(null);
            }}
          />
          <Button type="submit" size="field" disabled={text.trim() === ''}>
            <PlusIcon size={15} />
            Add
          </Button>
        </div>
        {error && (
          <p id="topic-error" role="alert" className="mt-2 flex items-center gap-1.5 text-xs">
            <WarningIcon size={14} className="shrink-0 text-critical" />
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
