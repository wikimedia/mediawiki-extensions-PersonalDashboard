<template>
	<div
		class="personal-dashboard-focused-header"
		:class="{ 'personal-dashboard-focused-header--centered': centered }">
		<!--
			A focused whole-page render has no dashboard behind it to close back
			onto, so there the arrow is a real link that loads one, the same link
			the server puts in a focused module's header.
		-->
		<a
			v-if="backHref"
			:href="backHref"
			:aria-label="backLabelText"
			class="cdx-button cdx-button--fake-button
				cdx-button--fake-button--enabled cdx-button--weight-quiet
				cdx-button--icon-only">
			<cdx-icon :icon="cdxIconArrowPrevious"></cdx-icon>
		</a>

		<cdx-button
			v-else
			weight="quiet"
			:aria-label="backLabelText"
			@click="$emit( 'back' )">
			<cdx-icon :icon="cdxIconArrowPrevious"></cdx-icon>
		</cdx-button>

		<component
			:is="headingLevel"
			class="personal-dashboard-focused-header__title">
			{{ title }}
		</component>

		<!--
			The mount slot for the module's header menu while this header stands
			in for the card's own. Minted whenever the stand-in names an id, since
			neither stand-in knows whether the module it shows declares a menu;
			for one that does not, the slot stays empty and shows nothing.
			A caller that renders this header itself puts its actions in the
			actions slot instead.
		-->
		<div
			v-if="actionsTargetId || $slots.actions"
			:id="actionsTargetId || undefined"
			class="personal-dashboard-focused-header__actions">
			<slot name="actions"></slot>
		</div>
	</div>
</template>

<script>
const { defineComponent } = require( 'vue' );
const { CdxButton, CdxIcon } = require( '../codex.js' );
const { cdxIconArrowPrevious } = require( '../icons.json' );

/**
 * The header of a view that takes the whole screen: a back arrow, a title and
 * an optional slot for actions. The focused module view uses it, and so can
 * any module that opens a view of its own on a narrow viewport.
 */

module.exports = defineComponent( {
	name: 'FocusedHeader',
	components: {
		CdxButton,
		CdxIcon
	},
	props: {
		title: {
			type: String,
			default: ''
		},
		// The dashboard's own URL on a focused whole-page render, or '' when
		// there's a dashboard already behind this render and closing is enough.
		backHref: {
			type: String,
			default: ''
		},
		// The id to mint for the header menu's mount slot, or '' to mint none.
		// The dialog and the frame pass different ids: <teleport> only
		// re-resolves when `to` changes, so a shared id would leave a
		// breakpoint-crossing swap between the two invisible to it.
		actionsTargetId: {
			type: String,
			default: ''
		},
		// The accessible name of the back arrow, or '' for "Return to the dashboard".
		// A view that goes back to a module names that module.
		backLabel: {
			type: String,
			default: ''
		},
		// The element of the title. Use 'h3' for a view that belongs to a module,
		// which has the h2.
		headingLevel: {
			type: String,
			default: 'h2',
			validator: ( value ) => [ 'h2', 'h3', 'h4' ].includes( value )
		},
		// Put the title in the center of the row, as the designs do for the
		// focused view on a narrow viewport.
		centered: {
			type: Boolean,
			default: false
		}
	},
	emits: [ 'back' ],
	setup() {
		return {
			cdxIconArrowPrevious
		};
	},
	computed: {
		backLabelText() {
			return this.backLabel || mw.msg( 'personal-dashboard-back-to-dashboard' );
		}
	}
} );
</script>

<style lang="less">
@import 'mediawiki.skin.variables.less';
@import '../../ext.personalDashboard.styles/variables.less';

.personal-dashboard-focused-header {
	.personal-dashboard-focused-header-frame();
	.personal-dashboard-focused-header-content();
	width: @size-full;

	// The same padding as the focused page header on a narrow viewport
	// (index.less). The padding is on the header itself, so that the divider
	// spans the full width.
	@media screen and ( max-width: @max-width-breakpoint-mobile ) {
		padding: @personal-dashboard-focused-header-padding;
	}

	// Pushed to the far end, opposite the back arrow, as the card header's own
	// slot is. CSSJanus flips this for RTL.
	&__actions {
		display: flex;
		flex: none;
		align-items: center;
		margin-left: auto;
		min-width: @min-size-interactive-pointer;
		min-height: @min-size-interactive-pointer;
	}

	// Heading 4 (T433896). Reset the skin styles for headings in the page body
	// (`.mw-body h2`), as a CdxDialog header does. The parent class makes the
	// selector more specific than the skin selector.
	& &__title {
		.personal-dashboard-module-header-title();
		margin: @spacing-0;
		padding: @spacing-0;
		border: 0;
		font-family: inherit;
		line-height: inherit;
		color: inherit;
	}

	&--centered &__title {
		.personal-dashboard-centered-header-title();
	}
}
</style>
