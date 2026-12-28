<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import BaseBreadcrumb from '../../ui/BaseBreadcrumb.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Add client wizard (plan section 5, step 0). One section at a time, with
// Back and Next, or a jump to any section from the list at the top. Nothing
// is saved until the last screen: Save draft, or Send invitations.
// With a leadId (Invite to portal) the same wizard turns an existing lead into a
// client: the name and the people come from the lead's record.
import { computed, nextTick, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import OptionalSteps from '../../components/OptionalSteps.vue';
import StepListEditor from '../../components/StepListEditor.vue';
import TemplatePicker from '../../components/TemplatePicker.vue';
import {
  adminApi,
  explain,
  LINK_SLOT_LABEL,
  STEP_TYPE_LABEL,
  FOR_WHOM_LABEL,
  PROVIDER_LABEL,
  type LinkSlot,
  type NewClient,
  type SigningCounter,
  type SigningProvider,
  type StepItem,
} from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { site } from '../../config/site';
import PortalIcon from '../../components/PortalIcon.vue';

const props = defineProps<{ leadId?: string }>();
const router = useRouter();
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/;

const sections = ['Client', 'Project', 'People', 'Links', 'Onboarding steps', 'Review and send'] as const;
const current = ref(0);
const heading = ref<HTMLElement | null>(null);

const form = reactive({
  name: '',
  peopleLimit: 3,
  projectName: '',
  contacts: [{ displayName: '', email: '' }] as { displayName: string; email: string }[],
  approverIndex: 0,
  // The kickoff call starts filled in with your Cal.com kickoff link; change it here for one client.
  links: { agreement: '', deposit_invoice: '', kickoff: site.kickoffCallUrl } as Record<LinkSlot, string>,
  signingProvider: 'pandadoc' as SigningProvider,
});
const counter = ref<SigningCounter | null>(null);
const steps = ref<StepItem[]>([]);
const kickoffDate = ref('');
/** Steps the default list marks off by default (such as the intake form): added only when ticked. */
const optionalSteps = ref<StepItem[]>([]);
const stepsProblem = ref('');
const problem = ref('');
const busy = ref(false);

onMounted(async () => {
  if (props.leadId) {
    try {
      const rec = await adminApi.crmRecord(props.leadId);
      if (rec.organization.lifecycle !== 'lead') {
        router.replace({ name: 'organization', params: { id: props.leadId } });
        return;
      }
      form.name = rec.organization.name;
      form.projectName = rec.deals[0]?.need ?? '';
      const withEmail = rec.contacts.filter((x) => x.email);
      if (withEmail.length) {
        form.contacts = withEmail.map((x) => ({ displayName: x.name, email: x.email ?? '' }));
        form.approverIndex = Math.max(0, withEmail.findIndex((x) => x.isMain));
      }
    } catch {
      problem.value = 'The lead could not be loaded. Reload the page to try again.';
    }
  }
  try {
    const all = (await adminApi.getDefaultSteps()).items;
    optionalSteps.value = all.filter((i) => i.startsOff);
    steps.value = all.filter((i) => !i.startsOff);
  } catch {
    stepsProblem.value = 'The default onboarding steps could not be loaded. Reload the page to try again.';
  }
  try {
    counter.value = await adminApi.signingCounter();
    if (counter.value.suggested) form.signingProvider = counter.value.suggested;
  } catch {
    counter.value = null;
  }
});

const linkSlots = computed(() => {
  const used = new Set(steps.value.map((s) => s.linkSlot).filter(Boolean) as LinkSlot[]);
  return (Object.keys(LINK_SLOT_LABEL) as LinkSlot[]).filter((s) => used.has(s));
});
/** Where to make what goes in a link field, opened in a new tab: the signing tool, Mercury, Cal.com. */
const toolFor = computed<Record<LinkSlot, { label: string; href: string; hint: string }>>(() => ({
  agreement: form.signingProvider === 'documenso'
    ? { label: 'Open Documenso', href: site.documensoUrl, hint: 'Make the agreement there, then paste its signing link here.' }
    : { label: 'Open PandaDoc', href: site.pandadocUrl, hint: 'Make the agreement there, then paste its signing link here.' },
  deposit_invoice: { label: 'Open Mercury', href: site.mercuryUrl, hint: 'Make the deposit invoice there, then paste its payment link here.' },
  kickoff: { label: 'Open Cal.com', href: site.kickoffCallUrl, hint: 'Filled in with your kickoff call. Change it if this client needs another link.' },
}));

function isHttps(v: string) {
  if (!v.trim()) return true;
  try {
    return new URL(v.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

/** What is still missing on a section, in plain words. Empty = fine. */
function check(i: number): string {
  switch (i) {
    case 0:
      if (!form.name.trim()) return 'Please enter the client name.';
      if (!Number.isInteger(form.peopleLimit) || form.peopleLimit < 1 || form.peopleLimit > 50)
        return 'The people limit must be a whole number from 1 to 50.';
      return '';
    case 1:
      return form.projectName.trim() ? '' : PROBLEMS.pleaseEnterTheProjectName;
    case 2: {
      if (form.contacts.length > form.peopleLimit)
        return `This client's people limit is ${form.peopleLimit}. Remove a contact or go back and raise the limit.`;
      for (const [n, c] of form.contacts.entries()) {
        if (!c.displayName.trim()) return `Please enter a name for contact ${n + 1}.`;
        if (!EMAIL.test(c.email.trim())) return `Please enter a valid email for contact ${n + 1}.`;
      }
      const emails = form.contacts.map((c) => c.email.trim().toLowerCase());
      if (new Set(emails).size !== emails.length) return 'Each contact needs a different email address.';
      return '';
    }
    case 3:
      for (const s of linkSlots.value)
        if (!isHttps(form.links[s])) return `${LINK_SLOT_LABEL[s]} must start with https://`;
      return '';
    case 4:
      if (steps.value.length === 0) return PROBLEMS.keepAtLeastOneOnboarding;
      for (const [n, s] of steps.value.entries()) {
        if (!s.title.trim()) return `Step ${n + 1} needs a title.`;
        if (s.link && !isHttps(s.link)) return `The link on step ${n + 1} must start with https://`;
      }
      return '';
    default:
      return '';
  }
}

/** Which section holds the field or problem the API refused, if any. */
function sectionFor(code: string, field?: string): number | null {
  if (code === 'email_in_use' || code === 'people_limit') return 2;
  if (code !== 'invalid_input' || !field) return null;
  if (field.startsWith('organization')) return 0;
  if (field.startsWith('project')) return 1;
  if (field.startsWith('contacts') || field.startsWith('approverIndex')) return 2;
  if (field.startsWith('links')) return 3;
  if (field.startsWith('steps')) return 4;
  return null;
}
/** The section to go back to for the current problem (shown as a link beside it). */
const fixAt = ref<number | null>(null);

async function go(to: number, keepProblem = false) {
  if (to === current.value) return;
  if (to > current.value) {
    for (let i = current.value; i < to; i++) {
      const msg = check(i);
      if (msg) {
        showProblem(msg, i);
        return;
      }
    }
  }
  if (!keepProblem) {
    problem.value = '';
    fixAt.value = null;
  }
  current.value = to;
  await nextTick();
  heading.value?.focus();
}

/** Shows a problem; on another section it adds a link that jumps there. */
function showProblem(msg: string, section: number | null) {
  problem.value = msg;
  fixAt.value = section !== null && section !== current.value ? section : null;
}

function addContact() {
  form.contacts.push({ displayName: '', email: '' });
}
function removeContact(i: number) {
  form.contacts.splice(i, 1);
  if (form.approverIndex >= form.contacts.length) form.approverIndex = 0;
  else if (form.approverIndex > i) form.approverIndex -= 1;
}

const linkFor = (s: StepItem) => s.link || (s.linkSlot ? form.links[s.linkSlot].trim() : '') || '';

const result = ref<null | { organizationId: string; message: string; ok: boolean }>(null);

async function submit(send: boolean) {
  for (let i = 0; i < sections.length - 1; i++) {
    const msg = check(i);
    if (msg) {
      showProblem(msg, i);
      return;
    }
  }
  busy.value = true;
  problem.value = '';
  fixAt.value = null;
  try {
    const links: Partial<Record<LinkSlot, string>> = {};
    for (const s of linkSlots.value) if (form.links[s].trim()) links[s] = form.links[s].trim();
    const payload: NewClient = {
      organization: { name: form.name.trim(), peopleLimit: form.peopleLimit },
      project: { name: form.projectName.trim() },
      contacts: form.contacts.map((c) => ({ displayName: c.displayName.trim(), email: c.email.trim() })),
      approverIndex: form.approverIndex,
      links,
      signingProvider: form.signingProvider,
      kickoffDate: kickoffDate.value || undefined,
      steps: steps.value.map((s) => ({ ...s, title: s.title.trim(), link: s.link?.trim() || null })),
      send,
    };
    const r = props.leadId ? await adminApi.crmInviteLead(props.leadId, payload) : await adminApi.createClient(payload);
    let message = 'Saved as a draft. You can send the invitations from the client page.';
    let ok = true;
    if (r.invitationError) {
      message = `Saved as a draft. ${explain(r.invitationError)}`;
      ok = false;
    } else if (r.invitations) {
      const sent = r.invitations.filter((x) => x.result === 'sent').length;
      ok = sent === r.invitations.length;
      message = ok
        ? `Invitations sent to all ${sent} ${sent === 1 ? 'person' : 'people'}.`
        : `Invitations sent to ${sent} of ${r.invitations.length}. The client page shows who still needs one.`;
    }
    result.value = { organizationId: r.organizationId, message, ok };
    await nextTick();
    heading.value?.focus();
  } catch (e) {
    if (e instanceof ApiError) showProblem(explain(e.code, e.field), sectionFor(e.code, e.field));
    else showProblem(explain('unknown'), null);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="wizard">
    <BaseBreadcrumb v-if="leadId" :items="[{ label: 'Organizations', to: { name: 'organizations' } }, { label: form.name || 'Organization', to: { name: 'organization', params: { id: leadId } } }, { label: 'Invite to portal' }]" />
    <BaseBreadcrumb v-else :items="[{ label: 'Organizations', to: { name: 'organizations' } }, { label: 'Invite to portal' }]" />

    <template v-if="result">
      <h1 ref="heading" tabindex="-1">{{ form.name }} is set up</h1>
      <p :class="result.ok ? 'ok' : 'problem'" role="status">{{ result.message }}</p>
      <BaseButton type="button" @click="router.push({ name: 'organization-project', params: { id: result.organizationId } })" icon="external" icon-only title="Open client">
        Open client
      </BaseButton>
    </template>

    <template v-else>
      <h1>Invite to portal</h1>
      <nav aria-label="Wizard sections">
        <ol class="wizard-progress">
          <li v-for="(s, i) in sections" :key="s" :aria-current="i === current ? 'step' : undefined">
            <span v-if="i >= current">{{ i + 1 }}. {{ s }}</span>
            <BaseButton v-else type="button" variant="link" @click="go(i)">{{ i + 1 }}. {{ s }}</BaseButton>
          </li>
        </ol>
      </nav>

      <form class="card" :class="{ 'short-form': current < 2 }" novalidate @submit.prevent="current < sections.length - 1 ? go(current + 1) : undefined">
        <h2 ref="heading" tabindex="-1">Step {{ current + 1 }} of {{ sections.length }}: {{ sections[current] }}</h2>

        <div v-if="current === 0">
          <label for="client-name">Client name (organization)</label>
          <BaseInput id="client-name" v-model="form.name" maxlength="200" autocomplete="organization" :readonly="!!leadId" />
          <p v-if="leadId" class="hint">This is the lead's name. It does not change here.</p>
          <label for="people-limit">People limit</label>
          <BaseInput id="people-limit" v-model.number="form.peopleLimit" type="number" min="1" max="50"
            aria-describedby="people-limit-hint" />
          <p id="people-limit-hint" class="hint">How many people at this client may have access at the same time. The usual number is 3.</p>
        </div>

        <div v-else-if="current === 1">
          <label for="project-name">Project name</label>
          <BaseInput id="project-name" v-model="form.projectName" maxlength="200" />
          <p class="hint">The client sees this name at the top of their project space.</p>
        </div>

        <div v-else-if="current === 2">
          <p>Add each person who should have access ({{ form.contacts.length }} of {{ form.peopleLimit }}), and choose the one named approver.</p>
          <fieldset v-for="(c, i) in form.contacts" :key="i" class="contact">
            <legend>Contact {{ i + 1 }}</legend>
            <label :for="`contact-name-${i}`">Name</label>
            <BaseInput :id="`contact-name-${i}`" v-model="c.displayName" maxlength="120" autocomplete="off" />
            <label :for="`contact-email-${i}`">Email</label>
            <BaseInput :id="`contact-email-${i}`" v-model="c.email" type="email" inputmode="email" autocomplete="off" />
            <label class="radio">
              <input v-model="form.approverIndex" type="radio" name="approver" :value="i" />
              Named approver (the only person who can approve or request changes)
            </label>
            <BaseButton v-if="form.contacts.length > 1" type="button" variant="secondary" @click="removeContact(i)" icon="trash">
              Remove contact {{ i + 1 }}
            </BaseButton>
          </fieldset>
          <BaseButton type="button" variant="secondary" :disabled="form.contacts.length >= form.peopleLimit" @click="addContact" icon="plus">
            Add contact
          </BaseButton>
        </div>

        <div v-else-if="current === 3">
          <p>These links fill the matching onboarding steps. You can leave one empty and add it later.</p>
          <template v-for="s in linkSlots" :key="s">
            <label :for="`link-${s}`">{{ LINK_SLOT_LABEL[s] }}</label>
            <BaseInput :id="`link-${s}`" v-model="form.links[s]" type="url" inputmode="url" :aria-describedby="`link-${s}-hint`" />
            <p :id="`link-${s}-hint`" class="hint link-tool">
              {{ toolFor[s].hint }}
              <a :href="toolFor[s].href" target="_blank" rel="noopener noreferrer"><PortalIcon name="external" />{{ toolFor[s].label }}<span class="sr-only"> (opens in a new tab)</span></a>
            </p>
            <fieldset v-if="s === 'agreement'">
              <legend>Signing tool for the agreement</legend>
              <p v-if="counter" class="hint">
                <template v-for="(p, i) in counter.providers" :key="p.provider">{{ i ? '. ' : '' }}{{ PROVIDER_LABEL[p.provider] }}: {{ p.used }} of {{ p.limit }} used this month</template>.
                <template v-if="!counter.suggested"> Both free allowances are used this month.</template>
              </p>
              <label v-for="p in (['pandadoc', 'documenso'] as const)" :key="p" class="radio">
                <input v-model="form.signingProvider" type="radio" name="signing-provider" :value="p" />
                {{ PROVIDER_LABEL[p] }}<template v-if="counter?.suggested === p"> (suggested)</template>
              </label>
            </fieldset>
          </template>
          <p v-if="linkSlots.length === 0">None of the onboarding steps uses these links.</p>
          <p class="note">Uploading the approved proposal (PDF) comes with file storage in Phase 4.</p>
        </div>

        <div v-else-if="current === 4">
          <p v-if="stepsProblem" class="problem" role="alert">{{ stepsProblem }}</p>
          <p>This client starts with a copy of your default steps. Changes here apply to this client only.</p>
          <OptionalSteps v-model="steps" :optional="optionalSteps" id-prefix="wizard-step" />
          <TemplatePicker id-prefix="wizard" v-model:kickoff="kickoffDate" @add="(items) => (steps = [...steps, ...items])" />
      <StepListEditor v-model="steps" id-prefix="wizard-step" show-links />
        </div>

        <div v-else>
          <h3>Client</h3>
          <p>{{ form.name }} (people limit {{ form.peopleLimit }}). Project: {{ form.projectName }}.</p>
          <h3>People</h3>
          <ul>
            <li v-for="(c, i) in form.contacts" :key="i">
              {{ c.displayName }}, {{ c.email.trim().toLowerCase() }}<strong v-if="i === form.approverIndex"> (named approver)</strong>
            </li>
          </ul>
          <h3>Onboarding steps</h3>
          <ol>
            <li v-for="(s, i) in steps" :key="i">
              {{ s.title }} <span class="hint">({{ STEP_TYPE_LABEL[s.type] }}, {{ FOR_WHOM_LABEL[s.forWhom] }})</span>
              <span v-if="s.type === 'external_link'" class="hint"> Link: {{ linkFor(s) || 'not added yet' }}</span>
            </li>
          </ol>
          <p class="note">
            <strong>Send invitations</strong> emails each person how to sign in with a code from their email.
            <strong>Save draft</strong> keeps everything here without emailing anyone; nobody can sign in until invited.
          </p>
        </div>

        <p v-if="problem" class="problem" role="alert">
          {{ problem }}
          <BaseButton v-if="fixAt !== null" type="button" variant="link" @click="go(fixAt, true)">
            Go to {{ fixAt + 1 }}. {{ sections[fixAt] }}
          </BaseButton>
        </p>

        <div class="row-actions">
          <BaseButton v-if="current > 0" type="button" variant="secondary" @click="go(current - 1)" icon="arrowLeft">Back</BaseButton>
          <BaseButton v-if="current < sections.length - 1" type="submit" icon="arrowRight">Next: {{ sections[current + 1] }}</BaseButton>
          <template v-else>
            <BaseButton type="button" :disabled="busy" @click="submit(true)" icon="send" icon-only title="Send invitations">Send invitations</BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="submit(false)" icon="check">Save draft</BaseButton>
          </template>
        </div>
      </form>
    </template>
  </div>
</template>

<style scoped>
.link-tool a { display: inline-flex; align-items: center; gap: .25rem; margin-left: .25rem; }
.short-form { display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: flex-end; }
.short-form > h2, .short-form > .problem { flex: 0 0 100%; margin: 0; }
.short-form > div:not(.row-actions) { flex: 1 1 20rem; }
.short-form > .row-actions { flex: none; margin: 0 0 .25rem; }
</style>
