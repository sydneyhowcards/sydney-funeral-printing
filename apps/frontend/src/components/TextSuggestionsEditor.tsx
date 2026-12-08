"use client";
import { useEffect, useState } from 'react';
import { TextSuggestionColumn, TextSuggestionSection, TextSuggestionsContent, DEFAULT_TEXT_SUGGESTIONS } from '@sfp/shared-types';
import { getTextSuggestions, saveTextSuggestions } from '@/lib/text-suggestions-api';
import { TextSuggestions } from '@/components/TextSuggestions';
import { toast } from 'react-hot-toast';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

const inputClass = 'mt-1 w-full rounded-md border bg-white p-3 text-sm text-slate-800';
const COLUMN_CHOICES: TextSuggestionColumn[] = [1, 2, 3];

/** Admin → Website Content panel for the public /artwork-specifications page. */
export function TextSuggestionsEditor() {
  const [content, setContent] = useState<TextSuggestionsContent>(DEFAULT_TEXT_SUGGESTIONS);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    getTextSuggestions()
      .then(setContent)
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));
  }, []);

  const setSections = (update: (sections: TextSuggestionSection[]) => TextSuggestionSection[]) =>
    setContent(previous => ({ ...previous, sections: update(previous.sections) }));
  const patchSection = (index: number, patch: Partial<TextSuggestionSection>) =>
    setSections(sections => sections.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const moveSection = (index: number, delta: -1 | 1) =>
    setSections(sections => {
      const target = index + delta;
      if (target < 0 || target >= sections.length) return sections;
      const next = [...sections];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  function validate(): string | null {
    if (!content.title.trim()) return 'Page title cannot be empty.';
    if (content.sections.length === 0) return 'Add at least one section.';
    for (const [i, section] of content.sections.entries()) {
      if (!section.title.trim()) return `Section ${i + 1} needs a heading.`;
      if (section.options.length === 0) return `"${section.title}" needs at least one option.`;
      if (section.options.some(option => !option.trim())) return `"${section.title}" has an empty option. Fill it in or remove it.`;
    }
    return null;
  }

  async function save() {
    const problem = validate();
    if (problem) { toast.error(problem); return; }
    setBusy(true);
    try {
      setContent(await saveTextSuggestions(content));
      toast.success('Artwork Specifications page published');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Artwork Specifications page (&ldquo;Need help with what to say?&rdquo;)</h1>
        <p className="text-slate-600">
          Edit the suggested text options customers can copy. Each section sits in one of three columns on desktop
          (on phones they stack in column order). Use Preview changes to check the layout, then Save and publish.
        </p>
      </header>

      {loading ? (
        <p>Loading page content...</p>
      ) : loadFailed ? (
        <p className="text-red-700">This page&rsquo;s content could not be loaded. Reload before editing &mdash; nothing has been changed.</p>
      ) : (
        <>
          <div className="flex gap-3 flex-wrap">
            <button disabled={busy} onClick={save} className="bg-[#1C75BC] text-white px-5 py-3 rounded-lg disabled:opacity-50">
              {busy ? 'Please wait...' : 'Save and publish'}
            </button>
            <button onClick={() => setPreview(!preview)} className="border px-5 py-3 rounded-lg">
              {preview ? 'Back to editing' : 'Preview changes'}
            </button>
            <a href="/artwork-specifications" target="_blank" rel="noreferrer" className="underline p-3">View published page</a>
          </div>

          {preview ? (
            <div className="bg-[#E8F1F8] rounded-xl"><TextSuggestions content={content} /></div>
          ) : (
            <fieldset disabled={busy} className="space-y-8">
              <label className="block font-semibold">
                Page title
                <input className={inputClass} value={content.title} onChange={e => setContent({ ...content, title: e.target.value })} />
              </label>
              <label className="block font-semibold">
                Introduction
                <textarea rows={3} className={inputClass} value={content.introduction} onChange={e => setContent({ ...content, introduction: e.target.value })} />
              </label>

              {content.sections.map((section, index) => (
                <section key={index} className="rounded-xl border p-5 space-y-4 bg-slate-50">
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="block font-semibold flex-1 min-w-[220px]">
                      Section heading
                      <input className={inputClass} value={section.title} onChange={e => patchSection(index, { title: e.target.value })} />
                    </label>
                    <label className="block text-sm font-semibold">
                      Column
                      <select
                        className={inputClass}
                        value={section.column}
                        onChange={e => patchSection(index, { column: Number(e.target.value) as TextSuggestionColumn })}
                      >
                        {COLUMN_CHOICES.map(column => <option key={column} value={column}>Column {column}</option>)}
                      </select>
                    </label>
                    <div className="flex gap-1 pb-1">
                      <button type="button" title="Move up" className="p-2 border rounded-md bg-white disabled:opacity-40" disabled={index === 0} onClick={() => moveSection(index, -1)}>
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button type="button" title="Move down" className="p-2 border rounded-md bg-white disabled:opacity-40" disabled={index === content.sections.length - 1} onClick={() => moveSection(index, 1)}>
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Remove section"
                        className="p-2 border rounded-md bg-white text-red-700 disabled:opacity-40"
                        disabled={content.sections.length === 1}
                        onClick={() => {
                          if (window.confirm(`Remove the "${section.title || 'untitled'}" section and all its options?`)) {
                            setSections(sections => sections.filter((_, i) => i !== index));
                          }
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {section.options.map((option, optionIndex) => (
                    <div key={optionIndex} className="space-y-1">
                      <label className="block text-sm">
                        Option {optionIndex + 1}
                        <textarea
                          rows={4}
                          className={inputClass}
                          value={option}
                          onChange={e => patchSection(index, { options: section.options.map((value, i) => (i === optionIndex ? e.target.value : value)) })}
                        />
                      </label>
                      <button
                        type="button"
                        className="text-sm text-red-700 underline disabled:opacity-40 disabled:no-underline"
                        disabled={section.options.length === 1}
                        onClick={() => patchSection(index, { options: section.options.filter((_, i) => i !== optionIndex) })}
                      >
                        Remove option
                      </button>
                    </div>
                  ))}
                  <button type="button" className="underline text-sm" onClick={() => patchSection(index, { options: [...section.options, ''] })}>
                    Add option
                  </button>
                </section>
              ))}

              <button
                type="button"
                className="inline-flex items-center gap-2 border border-dashed border-slate-400 px-4 py-3 rounded-lg text-sm font-semibold"
                onClick={() => setSections(sections => [...sections, { title: '', column: 3, options: [''] }])}
              >
                <Plus className="w-4 h-4" /> Add section
              </button>
            </fieldset>
          )}
        </>
      )}
    </div>
  );
}
