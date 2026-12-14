<template>
	<cdx-card
		class="personal-dashboard-feed__card"
		:separation
		:url="isCardLink ? url : ''"
		:target="isCardLink && openInNewTab ? '_blank' : null"
		:aria-label="isCardLink && ariaLabel ? ariaLabel : null"
		:class="{
			'cdx-card--is-link': hasOverlayLink,
			'personal-dashboard-feed__card--visited': markVisited && ( visited || clicked )
		}"
		@click="onCardClick"
	>
		<template v-if="$slots[ 'header-start' ]" #header-start>
			<slot name="header-start"></slot>
		</template>

		<template #title>
			<a
				v-if="hasOverlayLink"
				class="personal-dashboard-feed__card__link"
				:href="url"
				:target="openInNewTab ? '_blank' : null"
				:aria-label="ariaLabel"
				@click="onActivate"
			>
			</a>

			<span class="personal-dashboard-feed__card__header">
				<!-- The header alias keeps titles until GrowthExperiments and ModeratorToolkit
				use #title on a train. Remove it then (T447010). -->
				<slot name="title">
					<slot name="header"></slot>
				</slot>
			</span>
		</template>

		<template v-if="$slots[ 'header-end' ]" #header-end>
			<slot name="header-end"></slot>
		</template>

		<template v-if="$slots.meta" #description>
			<span class="personal-dashboard-feed__card__container">
				<span class="personal-dashboard-feed__card__meta">
					<slot name="meta"></slot>
				</span>

				<span v-if="$slots.description" class="personal-dashboard-feed__card__description">
					<slot name="description"></slot>
				</span>
			</span>
		</template>

		<template v-else-if="$slots.description" #description>
			<slot name="description"></slot>
		</template>

		<template v-if="$slots.footer" #footer>
			<slot name="footer"></slot>
		</template>

		<template v-if="$slots[ 'supporting-text' ]" #supporting-text>
			<slot name="supporting-text"></slot>
		</template>
	</cdx-card>
</template>

<script>
const { defineComponent, ref } = require( 'vue' );
const { CdxCard } = require( '../codex.js' );

/**
 * The shared feed card chrome: the Codex card, the whole-card link, the visited
 * state, and the Codex card slots a feed item is laid out in, plus the meta row.
 *
 * By default the Codex card itself is the link. A card with links or buttons
 * inside sets overlayLink instead: the link is then an overlay, because inner
 * links (the page title, the editor, a comment permalink) have to stay
 * separately clickable, and nesting them inside an anchor is invalid HTML.
 *
 * A module fills the slots from its own item shape and keeps its own class on
 * the element for anything specific to it. Classes and data attributes fall
 * through as attrs, so a module's selectors keep resolving against the rendered
 * card.
 */
module.exports = defineComponent( {
	name: 'FeedCard',
	components: { CdxCard },
	inject: {
		// FeedPanel switches its cards to divider rows in the narrow full list.
		separation: {
			from: 'personalDashboardFeedSeparation',
			default: 'outline'
		}
	},
	props: {
		// Where the whole card leads. Omit it for a card with no single
		// destination; only the slotted links are then clickable.
		url: {
			type: String,
			default: ''
		},
		// When the card is clicked, navigate to the url in a new tab.
		openInNewTab: {
			type: Boolean,
			default: false
		},
		// Dims the card after a click on its link, so a user can see which items
		// they opened. Codex cards have no visited state, so it is opt-in.
		markVisited: {
			type: Boolean,
			default: false
		},
		// Dims the card from the module's own record of what the reader saw, for
		// items opened somewhere other than this card's link. Needs markVisited.
		visited: {
			type: Boolean,
			default: false
		},
		// Draws the whole-card link as an overlay inside the card, and does not
		// make the card itself a link. Set it on a card with links or buttons
		// inside, because a link cannot contain other links or buttons.
		overlayLink: {
			type: Boolean,
			default: false
		},
		// Labels the whole-card link. The overlay link has no text of its own,
		// so it needs a label. A card that is itself a link reads its own text.
		ariaLabel: {
			type: String,
			default: ''
		}
	},
	// The event carries the click, so a module can take the card over and open
	// the item its own way. The link is left to do its own work until one calls
	// preventDefault() on it.
	emits: [ 'activate' ],
	setup() {
		return {
			// A click on this card's own link. The card dims itself from this,
			// thus a module that keeps no record of what the reader opened needs
			// no state of its own.
			clicked: ref( false )
		};
	},
	computed: {
		hasOverlayLink() {
			return this.overlayLink && !!this.url;
		},
		isCardLink() {
			return !this.overlayLink && !!this.url;
		}
	},
	methods: {
		// The overlay link has its own click handler, so only a card that is
		// itself a link handles the click here.
		onCardClick( event ) {
			if ( this.isCardLink ) {
				this.onActivate( event );
			}
		},
		onActivate( event ) {
			this.clicked = true;
			this.$emit( 'activate', event );
		}
	}
} );
</script>
