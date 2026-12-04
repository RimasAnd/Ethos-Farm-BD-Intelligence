import { BookOpenCheck, CircleAlert, Plus, Save, X } from 'lucide-react';
import { useState } from 'react';

import type { CompanyKnowledge } from '@rayfin-app/shared';

import {
  DemoBadge,
  EmptyState,
  FormField,
  PageHeading,
  Panel,
} from '../components/ui';

export function CompanyKnowledgePage({
  knowledge,
  onSave,
}: {
  knowledge: CompanyKnowledge;
  onSave: (knowledge: CompanyKnowledge) => void;
}) {
  const [draft, setDraft] = useState<CompanyKnowledge>(() =>
    cloneKnowledge(knowledge)
  );
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const visibleVerticals = editing ? draft.verticals : knowledge.verticals;

  function updateVertical(
    index: number,
    update: Partial<CompanyKnowledge['verticals'][number]>
  ) {
    setDraft((current) => ({
      ...current,
      verticals: current.verticals.map((vertical, currentIndex) =>
        currentIndex === index ? { ...vertical, ...update } : vertical
      ),
    }));
  }

  function saveDraft() {
    onSave(cloneKnowledge(draft));
    setEditing(false);
    setSaved(true);
  }

  function cancelEdit() {
    setDraft(cloneKnowledge(knowledge));
    setEditing(false);
    setSaved(false);
  }

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="ADMINISTRATION"
        title="Company Knowledge"
        description="Maintain the approved commercial source of truth used for future opportunity assessments."
        actions={
          <div className="heading-status">
            <DemoBadge />
            {editing ? (
              <>
                <button className="button-secondary" onClick={cancelEdit} type="button">
                  <X aria-hidden="true" size={16} />
                  Cancel
                </button>
                <button className="button-primary" onClick={saveDraft} type="button">
                  <Save aria-hidden="true" size={16} />
                  Save draft
                </button>
              </>
            ) : (
              <button
                className="button-primary"
                onClick={() => {
                  setSaved(false);
                  setEditing(true);
                }}
                type="button"
              >
                <BookOpenCheck aria-hidden="true" size={16} />
                Edit knowledge
              </button>
            )}
          </div>
        }
      />

      <div className="notice-banner warning-banner">
        <CircleAlert aria-hidden="true" size={18} />
        <p>
          <strong>Demo-only edits.</strong> Changes are held in this browser
          session. No shared database or administrator authorization is
          configured yet.
        </p>
      </div>
      {saved && (
        <div className="inline-confirmation" role="status">
          Draft updated for this browser session only.
        </div>
      )}

      <Panel
        title="Company profile"
        subtitle="Only confirmed company information should be added here."
      >
        <div className="knowledge-profile-grid">
          <FormField label="Company name">
            <input
              disabled={!editing}
              onChange={(event) =>
                setDraft((current) => ({ ...current, companyName: event.target.value }))
              }
              value={editing ? draft.companyName : knowledge.companyName}
            />
          </FormField>
          <FormField label="Geographical delivery capabilities">
            <input
              disabled={!editing}
              onChange={(event) =>
                setDraft((current) => ({ ...current, deliveryRegions: event.target.value }))
              }
              placeholder="Not recorded"
              value={editing ? draft.deliveryRegions : knowledge.deliveryRegions}
            />
          </FormField>
          <FormField className="form-field-wide" label="Company profile">
            <textarea
              disabled={!editing}
              onChange={(event) =>
                setDraft((current) => ({ ...current, profileSummary: event.target.value }))
              }
              placeholder="No approved company profile has been entered."
              rows={3}
              value={editing ? draft.profileSummary : knowledge.profileSummary}
            />
          </FormField>
        </div>
      </Panel>

      <Panel
        title="Commercial verticals and services"
        subtitle="Initial taxonomy supplied for this project; amend as approved."
        action={
          editing ? (
            <button
              className="text-action"
              onClick={() =>
                setDraft((current) => ({
                  ...current,
                  verticals: [
                    ...current.verticals,
                    {
                      id: `vertical-${Date.now()}`,
                      name: '',
                      description: '',
                      services: [],
                    },
                  ],
                }))
              }
              type="button"
            >
              <Plus aria-hidden="true" size={15} />
              Add vertical
            </button>
          ) : null
        }
      >
        <div className="vertical-grid">
          {visibleVerticals.map((displayVertical, index) => {
            return (
              <article className="vertical-card" key={displayVertical.id}>
                {editing ? (
                  <>
                    <FormField label="Vertical name">
                      <input
                        onChange={(event) =>
                          updateVertical(index, { name: event.target.value })
                        }
                        value={displayVertical.name}
                      />
                    </FormField>
                    <FormField label="Description">
                      <textarea
                        onChange={(event) =>
                          updateVertical(index, { description: event.target.value })
                        }
                        rows={2}
                        value={displayVertical.description}
                      />
                    </FormField>
                    <FormField label="Services - one per line">
                      <textarea
                        onChange={(event) =>
                          updateVertical(index, {
                            services: event.target.value
                              .split('\n')
                              .map((service) => service.trim())
                              .filter(Boolean),
                          })
                        }
                        rows={5}
                        value={displayVertical.services.join('\n')}
                      />
                    </FormField>
                  </>
                ) : (
                  <>
                    <span className="vertical-index">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3>{displayVertical.name}</h3>
                    <p>{displayVertical.description}</p>
                    <ul>
                      {displayVertical.services.map((service) => (
                        <li key={service}>{service}</li>
                      ))}
                    </ul>
                  </>
                )}
              </article>
            );
          })}
        </div>
      </Panel>

      <div className="knowledge-grid knowledge-grid-triple">
        <ListEditor
          title="Procurement keywords"
          description="No approved keywords have been added."
          editing={editing}
          items={knowledge.procurementKeywords}
          onChange={(items) =>
            setDraft((current) => ({ ...current, procurementKeywords: items }))
          }
          draftItems={draft.procurementKeywords}
        />
        <ListEditor
          title="Commercial exclusions"
          description="No approved exclusions have been added."
          editing={editing}
          items={knowledge.commercialExclusions}
          onChange={(items) =>
            setDraft((current) => ({ ...current, commercialExclusions: items }))
          }
          draftItems={draft.commercialExclusions}
        />
      </div>

      <div className="knowledge-grid">
        <ListEditor
          title="Credentials"
          description="No approved credentials have been added."
          editing={editing}
          items={knowledge.credentials}
          draftItems={draft.credentials}
          onChange={(items) =>
            setDraft((current) => ({ ...current, credentials: items }))
          }
        />
        <ListEditor
          title="Case studies"
          description="No verified case studies have been added."
          editing={editing}
          items={knowledge.caseStudies}
          draftItems={draft.caseStudies}
          onChange={(items) =>
            setDraft((current) => ({ ...current, caseStudies: items }))
          }
        />
        <ListEditor
          title="Opportunity assessment rules"
          description="No approved assessment rules have been added."
          editing={editing}
          items={knowledge.assessmentRules}
          draftItems={draft.assessmentRules}
          onChange={(items) =>
            setDraft((current) => ({ ...current, assessmentRules: items }))
          }
        />
      </div>

      <div className="knowledge-footnote">
        All future AI assessments must retrieve this approved knowledge before
        making a commercial recommendation.
      </div>
    </div>
  );
}

function ListEditor({
  title,
  description,
  items,
  draftItems,
  editing,
  onChange,
}: {
  title: string;
  description: string;
  items: string[];
  draftItems: string[];
  editing: boolean;
  onChange: (items: string[]) => void;
}) {
  return (
    <Panel
      title={title}
      subtitle={items.length ? `${items.length} configured` : description}
    >
      {editing ? (
        <textarea
          aria-label={title}
          onChange={(event) =>
            onChange(
              event.target.value
                .split('\n')
                .map((item) => item.trim())
                .filter(Boolean)
            )
          }
          placeholder="Enter one item per line"
          rows={4}
          value={draftItems.join('\n')}
        />
      ) : items.length ? (
        <div className="tag-list">
          {items.map((item) => (
            <span className="tag" key={item}>
              {item}
            </span>
          ))}
        </div>
      ) : (
        <EmptyState title="Not configured" description={description} />
      )}
    </Panel>
  );
}

function cloneKnowledge(source: CompanyKnowledge): CompanyKnowledge {
  return {
    ...source,
    verticals: source.verticals.map((vertical) => ({
      ...vertical,
      services: [...vertical.services],
    })),
    procurementKeywords: [...source.procurementKeywords],
    commercialExclusions: [...source.commercialExclusions],
    credentials: [...source.credentials],
    caseStudies: [...source.caseStudies],
    assessmentRules: [...source.assessmentRules],
  };
}

