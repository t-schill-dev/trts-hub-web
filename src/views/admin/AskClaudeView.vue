<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import BaseButton from '../../ui/BaseButton.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseTextarea from '../../ui/BaseTextarea.vue';
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain, formatDateTime } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';
import type { z } from 'zod';
import type * as c from '../../contract';
import { AI_MAX_CHARS } from '../../contract';
import '../../preview/preview.css';

// Start page for Claude. Three steps and nothing automatic: you ask, you read exactly what would be sent (names, emails and
// phone numbers are masked) and may edit it, then you approve and send. Claude's answer is saved as a draft. Claude cannot
// send an email, change a stage or edit a contact from here.
const session = useSession();
type Start = z.output<typeof c.aiStartResponse>;
type Preview = z.output<typeof c.aiPreviewResponse>;
type Draft = z.output<typeof c.aiDraft>;

const start = ref<Start | null>(null);
const people = ref<{ id: string; name: string }[]>([]);
const loadProblem = ref('');
const question = ref('');
const orgId = ref('');
const model = ref<(typeof c.AI_MODELS)[number]>('claude-haiku-5-5');
const preview = ref<Preview | null>(null);
const outgoing = ref('');
const approved = ref(false);
const busy = ref<'' | 'preview' | 'send'>('');
const problem = ref('');
const latest = ref<Draft | null>(null);

async function load() {
  try {
    start.value = await adminApi.aiStart();
    model.value = start.value.defaultModel;
    people.value = (await adminApi.crmContacts()).map((x) => ({ id: x.organizationId, name: x.name })).sort((a, b) => a.name.localeCompare(b.name));
  } catch { loadProblem.value = 'We could not load this page. Please reload.'; }
}
onMounted(() => { if (session.isOwner) void load(); });

const fail = (e: unknown) => (e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.thatDidNotWorkPlease);

async function showPreview() {
  busy.value = 'preview'; problem.value = ''; latest.value = null;
  try {
    preview.value = await adminApi.aiPreview(question.value, orgId.value || null);
    outgoing.value = preview.value.outgoing;
    approved.value = false;
  } catch (e) { problem.value = fail(e); }
  busy.value = '';
}
// Anything you typed into the preview that looks like an email or phone number is shown here before you approve.
const leftovers = computed(() => {
  const t = outgoing.value;
  const emails = t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+/g) ?? [];
  const phones = (t.match(/\+?\(?\d[\d\s().-]{5,18}\d/g) ?? []).filter((m) => m.replace(/\D/g, '').length >= 7 && !/^\d{4}-\d{2}-\d{2}$/.test(m.trim()));
  return [...emails, ...phones];
});
async function send() {
  if (!preview.value || !approved.value) return;
  busy.value = 'send'; problem.value = '';
  try {
    const r = await adminApi.aiSend({ outgoing: outgoing.value, restore: preview.value.restore, model: model.value, organizationId: orgId.value || null });
    latest.value = r.draft;
    preview.value = null; question.value = ''; approved.value = false;
    start.value = await adminApi.aiStart();
  } catch (e) { problem.value = fail(e); }
  busy.value = '';
}
async function discard(id: string) {
  try { await adminApi.aiDiscard(id); if (latest.value?.id === id) latest.value = null; start.value = await adminApi.aiStart(); }
  catch (e) { problem.value = fail(e); }
}
const money = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const modelName = (id: string) => start.value?.models.find((m) => m.id === id)?.name ?? id;
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Ask Claude</h1>
      <p class="lead-line">Ask a question, or pick a contact for a summary. You read exactly what would be sent before anything leaves the hub. Claude only writes drafts for you to read.</p>
    </div>
  </div>
  <p v-if="!session.isOwner" class="note">Only the owner can use this page.</p>
  <template v-else>
    <p v-if="loadProblem" class="problem" role="alert">{{ loadProblem }}</p>
    <template v-else-if="start">
      <p v-if="!start.configured" class="note">
        Claude is not connected yet. The key is added once, in Cloudflare, as a secret named ANTHROPIC_API_KEY on this hub's API worker. You can still use step 1 and step 2 to see what would be sent.
      </p>
      <p class="note">This month: {{ start.monthCalls }} {{ start.monthCalls === 1 ? 'question' : 'questions' }}, about {{ money(start.monthCostUsd) }}. This is an estimate. The Anthropic Console shows the real bill.</p>

      <section v-if="!preview" class="card" aria-labelledby="ask-h">
        <h2 id="ask-h">1. What do you want to do?</h2>
        <label for="ask-q">Your question</label>
        <BaseTextarea id="ask-q" v-model="question" rows="4" :maxlength="AI_MAX_CHARS" placeholder="For example: Summarize where we are with this lead and suggest a next step." />
        <label for="ask-who">Contact or client (optional)</label>
        <BaseSelect id="ask-who" v-model="orgId">
          <option value="">No contact</option>
          <option v-for="p in people" :key="p.id" :value="p.id">{{ p.name }}</option>
        </BaseSelect>
        <p class="hint">With a contact, the record (people, deals and recent activity) is added to your question. Private notes are never included.</p>
        <p class="hint">{{ question.length }} of {{ AI_MAX_CHARS }} characters. Question and contact record together can be at most {{ AI_MAX_CHARS }}; the record is cut short to fit.</p>
        <BaseButton :disabled="!question.trim() || busy === 'preview'" @click="showPreview">{{ busy === 'preview' ? 'Preparing…' : 'Show what will be sent' }}</BaseButton>
      </section>

      <section v-else class="card" aria-labelledby="prev-h">
        <h2 id="prev-h">2. Check what will be sent</h2>
        <p>
          Masked for you: {{ preview.masked.names }} {{ preview.masked.names === 1 ? 'name' : 'names' }},
          {{ preview.masked.emails }} {{ preview.masked.emails === 1 ? 'email' : 'emails' }},
          {{ preview.masked.phones }} phone {{ preview.masked.phones === 1 ? 'number' : 'numbers' }}<template v-if="preview.organizationName">, and the organization name</template>.
          Placeholders like [Name 1] are put back in the answer you read here. Claude never sees the real ones.
        </p>
        <label for="ask-out">Text that will be sent. You can edit it.</label>
        <BaseTextarea id="ask-out" v-model="outgoing" rows="12" :maxlength="AI_MAX_CHARS" />
        <p class="hint">{{ outgoing.length }} of {{ AI_MAX_CHARS }} characters.<template v-if="preview.contextTrimmed"> The contact record was cut short to stay inside the limit.</template></p>
        <p v-if="leftovers.length" class="problem" role="alert">This text still has an email or phone number in it. If you meant to send it, go ahead. If not, take it out.</p>
        <details>
          <summary>Instructions sent along with it</summary>
          <pre class="plain">{{ preview.system }}</pre>
        </details>
        <label for="ask-model">Model</label>
        <BaseSelect id="ask-model" v-model="model">
          <option v-for="m in start.models" :key="m.id" :value="m.id">{{ m.name }}: {{ m.note }}</option>
        </BaseSelect>
        <p class="hint">Claude writes at most {{ start.maxTokens }} tokens (about 1,100 words).</p>
        <label class="check"><input v-model="approved" type="checkbox" /> I read this text and I approve sending it to Claude.</label>
        <div class="row">
          <BaseButton :disabled="!approved || !start.configured || busy === 'send'" @click="send">{{ busy === 'send' ? 'Waiting for Claude…' : 'Send to Claude' }}</BaseButton>
          <BaseButton variant="secondary" :disabled="busy === 'send'" @click="preview = null">Back</BaseButton>
        </div>
      </section>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>

      <section v-if="latest" class="card" aria-labelledby="ans-h">
        <h2 id="ans-h">Answer saved as a draft</h2>
        <p class="hint">{{ latest.label }} · {{ modelName(latest.model) }} · {{ latest.inputTokens }} in, {{ latest.outputTokens }} out · about {{ money(latest.estCostUsd) }}</p>
        <h3>{{ latest.title }}</h3>
        <pre class="plain">{{ latest.body }}</pre>
      </section>

      <section v-if="start.drafts.length" aria-labelledby="drafts-h">
        <h2 id="drafts-h">Drafts from Claude</h2>
        <article v-for="d in start.drafts" :key="d.id" class="card">
          <h3>{{ d.title }}</h3>
          <p class="hint">{{ d.label }} · {{ formatDateTime(d.createdAt) }}<template v-if="d.organizationName"> · {{ d.organizationName }}</template> · {{ modelName(d.model) }} · about {{ money(d.estCostUsd) }}</p>
          <pre class="plain">{{ d.body }}</pre>
          <BaseButton variant="secondary" @click="discard(d.id)">Discard</BaseButton>
        </article>
      </section>
    </template>
  </template>
</template>

<style scoped>
.plain { white-space: pre-wrap; font: inherit; margin: 0 0 var(--space-3, 12px); }
.check { display: flex; gap: 8px; align-items: flex-start; margin: 12px 0; }
.row { display: flex; gap: 12px; flex-wrap: wrap; }
</style>
