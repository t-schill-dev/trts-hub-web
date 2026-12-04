<script setup lang="ts">
// The stages as buttons: click one to move the deal there. The current stage is
// filled; Lost asks for a reason first (Not a fit, No reply, and so on). The
// group label (Lead, Opportunity, Client, Later) sits on the first stage of each
// group, so the category a stage gives is visible before clicking.
// Read-only (the assistant) shows the same chips without buttons.
import { ref } from 'vue';
import type { CrmStage } from '../contract';
import { BOARD_GROUPS, LOST_REASONS, STAGE_LABEL } from '../lib/crm';

const props = defineProps<{ id: string; stage: CrmStage; name: string; disabled?: boolean; readOnly?: boolean }>();
const emit = defineEmits<{ move: [stage: CrmStage, lostReason?: string] }>();

const asking = ref(false);
const reason = ref<string>(LOST_REASONS[0]);
const other = ref('');
const problem = ref('');

function pick(s: CrmStage) {
  if (s === props.stage) return;
  if (s === 'lost') {
    asking.value = true;
    return;
  }
  asking.value = false;
  emit('move', s);
}
function saveLost() {
  const text = reason.value === 'Other' ? other.value.trim() : reason.value;
  if (!text) {
    problem.value = 'Type the reason first.';
    document.getElementById(`lro-${props.id}`)?.focus();
    return;
  }
  problem.value = '';
  asking.value = false;
  emit('move', 'lost', text);
}
</script>

<template>
  <div class="stage-buttons">
    <ol class="stage-steps" :aria-label="readOnly ? `Stage of ${name}` : `Move ${name} to a stage`">
      <template v-for="g in BOARD_GROUPS" :key="g.category">
        <li v-for="s in g.stages" :key="s">
          <span v-if="readOnly" class="chip" :aria-current="s === stage ? 'step' : undefined">
            <span v-if="s === g.stages[0]" class="group">{{ g.label }} ·</span> {{ STAGE_LABEL[s] }}
          </span>
          <button v-else type="button" class="chip" :aria-pressed="s === stage" :disabled="disabled" @click="pick(s)">
            <span v-if="s === g.stages[0]" class="group">{{ g.label }} ·</span> {{ STAGE_LABEL[s] }}
          </button>
        </li>
      </template>
      <li>
        <span v-if="readOnly" class="chip lost" :aria-current="stage === 'lost' ? 'step' : undefined">Lost</span>
        <button v-else type="button" class="chip lost" :aria-pressed="stage === 'lost'" :aria-expanded="asking" :disabled="disabled" @click="pick('lost')">Lost…</button>
      </li>
    </ol>
    <form v-if="asking" class="lost-reason" novalidate @submit.prevent="saveLost">
      <label :for="`lr-${id}`">Why is it lost?</label>
      <select :id="`lr-${id}`" v-model="reason">
        <option v-for="r in LOST_REASONS" :key="r">{{ r }}</option>
        <option>Other</option>
      </select>
      <template v-if="reason === 'Other'">
        <label :for="`lro-${id}`">Reason</label>
        <input :id="`lro-${id}`" v-model="other" maxlength="500" />
      </template>
      <div class="row-actions">
        <button type="submit" :disabled="disabled">Mark as Lost</button>
        <button type="button" class="secondary" @click="(asking = false), (problem = '')">Cancel</button>
      </div>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    </form>
  </div>
</template>

<style scoped>
.stage-buttons { margin-bottom: 1rem; }
.stage-steps { display: flex; gap: 6px; flex-wrap: wrap; list-style: none; padding: 0; margin: .5rem 0 0; }
/* The older chip list (preview.css) styled each li as a pill; here the button is the pill. */
.stage-steps li { padding: 0; background: none; border-radius: 0; }
.chip {
  display: inline-flex; align-items: center; gap: .3rem; min-height: 36px; margin: 0; padding: 0 14px;
  border-radius: 999px; border: 1px solid var(--line); background: var(--white); color: var(--navy);
  font-size: var(--text-ui); font-weight: 700; line-height: 1.2;
}
.chip .group { color: var(--muted); font-weight: 400; }
button.chip { cursor: pointer; }
/* Set every colour on hover: the site-wide button:hover would otherwise turn the text white. */
button.chip:hover:not(:disabled):not([aria-pressed='true']) { background: var(--sea-soft); border-color: var(--navy); color: var(--navy); }
button.chip:hover:not(:disabled):not([aria-pressed='true']) .group { color: var(--muted); }
button.chip[aria-pressed='true']:hover { background: var(--navy); color: var(--white); }
.chip[aria-pressed='true'], .chip[aria-current='step'] { background: var(--navy); border-color: var(--navy); color: var(--white); cursor: default; }
.chip[aria-pressed='true'] .group, .chip[aria-current='step'] .group { color: inherit; }
.chip.lost:not([aria-pressed='true']):not([aria-current='step']) { background: var(--later-bg); color: var(--later-fg); }
button.chip:disabled:not([aria-pressed='true']) { background: var(--later-bg); color: var(--later-fg); border-color: var(--line); }
.lost-reason { margin-top: .75rem; display: grid; gap: .5rem; max-width: 28rem; }
.lost-reason label { margin: 0; }
</style>
