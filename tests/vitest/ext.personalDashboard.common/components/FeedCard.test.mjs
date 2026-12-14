import { test, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import FeedCard from '/resources/ext.personalDashboard.common/components/FeedCard.vue';

const VISITED_CLASS = 'personal-dashboard-feed__card--visited';
const LINK_SELECTOR = '.personal-dashboard-feed__card__link';

function mountCard( props = {}, slots = {} ) {
	return mount( FeedCard, {
		props,
		slots: Object.assign( { title: '<div class="test-title">Title</div>' }, slots )
	} );
}

/**
 * Click a link of the card. The href is removed first, or happy-dom fetches the URL.
 *
 * @param {Object} link The wrapper of the link element
 */
async function clickLink( link ) {
	link.element.removeAttribute( 'href' );
	await link.trigger( 'click' );
}

test( 'renders the title slot', () => {
	const wrapper = mountCard();

	expect( wrapper.find( '.personal-dashboard-feed__card__header .test-title' ).exists() )
		.toStrictEqual( true );
} );

test( 'renders the header slot as an alias of the title slot', () => {
	const wrapper = mount( FeedCard, { slots: { header: '<div class="test-header">Title</div>' } } );

	expect( wrapper.find( '.personal-dashboard-feed__card__header .test-header' ).exists() )
		.toStrictEqual( true );
} );

test( 'passes the header-start, header-end and footer slots through to the card', () => {
	const wrapper = mountCard( {}, {
		'header-start': '<span class="test-header-start">Chip</span>',
		'header-end': '<span class="test-header-end">3</span>',
		footer: '<span class="test-footer">Footer</span>'
	} );

	expect( wrapper.find( '.cdx-card__text__header-start .test-header-start' ).exists() ).toStrictEqual( true );
	expect( wrapper.find( '.cdx-card__text__header-end .test-header-end' ).exists() ).toStrictEqual( true );
	expect( wrapper.find( '.cdx-card__text__footer .test-footer' ).exists() ).toStrictEqual( true );
} );

test( 'omits the meta and description rows when nothing fills them', () => {
	const wrapper = mountCard();

	expect( wrapper.find( '.personal-dashboard-feed__card__meta' ).exists() ).toStrictEqual( false );
	expect( wrapper.find( '.personal-dashboard-feed__card__description' ).exists() ).toStrictEqual( false );
} );

test( 'renders the meta and description rows when filled', () => {
	const wrapper = mountCard( {}, {
		meta: '<span>A user</span>',
		description: 'The latest comment'
	} );

	expect( wrapper.find( '.personal-dashboard-feed__card__meta' ).text() ).toStrictEqual( 'A user' );
	expect( wrapper.find( '.personal-dashboard-feed__card__description' ).text() ).toStrictEqual( 'The latest comment' );
} );

test( 'renders a description without meta as the Codex card description', () => {
	const wrapper = mountCard( {}, { description: 'French painter' } );

	expect( wrapper.find( '.cdx-card__text__description' ).text() ).toStrictEqual( 'French painter' );
	expect( wrapper.find( '.personal-dashboard-feed__card__container' ).exists() ).toStrictEqual( false );
} );

test( 'passes supporting text through to the card', () => {
	const wrapper = mountCard( {}, { 'supporting-text': '<span class="test-chip">Major</span>' } );

	expect( wrapper.find( '.test-chip' ).exists() ).toStrictEqual( true );
} );

// A module can still label a link card while it moves to the card's own text.
test( 'is itself a labelled link to its destination', () => {
	const wrapper = mountCard( { url: '/wiki/Foo', ariaLabel: 'Fix the links on Foo' } );

	expect( wrapper.element.tagName ).toStrictEqual( 'A' );
	expect( wrapper.attributes( 'href' ) ).toStrictEqual( '/wiki/Foo' );
	expect( wrapper.attributes( 'aria-label' ) ).toStrictEqual( 'Fix the links on Foo' );
	expect( wrapper.classes() ).toContain( 'cdx-card--is-link' );
	expect( wrapper.find( LINK_SELECTOR ).exists() ).toStrictEqual( false );
} );

test( 'leaves the label off a link card without one, so the card reads its own text', () => {
	const wrapper = mountCard( { url: '/wiki/Foo' } );

	expect( wrapper.attributes( 'aria-label' ) ).toBeUndefined();
} );

test( 'opens a link card in the current tab by default', () => {
	const wrapper = mountCard( { url: '/wiki/Foo' } );

	expect( wrapper.attributes( 'target' ) ).toBeUndefined();
} );

test( 'opens a link card in a new tab when openInNewTab is set', () => {
	const wrapper = mountCard( { url: '/wiki/Foo', openInNewTab: true } );

	expect( wrapper.attributes( 'target' ) ).toStrictEqual( '_blank' );
} );

test( 'marks a link card visited once it is clicked', async () => {
	const wrapper = mountCard( { url: '/wiki/Foo', markVisited: true } );

	expect( wrapper.classes() ).not.toContain( VISITED_CLASS );

	await clickLink( wrapper );

	expect( wrapper.classes() ).toContain( VISITED_CLASS );
} );

test( 'hands the click on a link card to whoever wants to take the card over', async () => {
	const wrapper = mountCard( { url: '/wiki/Foo' } );

	await clickLink( wrapper );

	expect( wrapper.emitted( 'activate' ) ).toHaveLength( 1 );
	expect( wrapper.emitted( 'activate' )[ 0 ][ 0 ] ).toBeInstanceOf( Event );
} );

test( 'gives a module capture listener the link card, so it can cancel the click', () => {
	let listenerTarget = null;
	const wrapper = mount( FeedCard, {
		props: { url: '/wiki/Foo' },
		attrs: {
			onClickCapture: ( event ) => {
				listenerTarget = event.currentTarget;
				event.preventDefault();
			}
		},
		slots: { title: '<span class="test-title">Title</span>' }
	} );
	wrapper.element.removeAttribute( 'href' );
	const clickEvent = new MouseEvent( 'click', { bubbles: true, cancelable: true } );

	wrapper.find( '.test-title' ).element.dispatchEvent( clickEvent );

	expect( listenerTarget ).toBe( wrapper.element );
	expect( clickEvent.defaultPrevented ).toStrictEqual( true );
} );

test( 'covers an overlayLink card with a labelled link to its destination', () => {
	const wrapper = mountCard( { url: '/wiki/Foo', overlayLink: true, ariaLabel: 'Review the edit to Foo' } );

	const link = wrapper.find( LINK_SELECTOR );
	expect( link.attributes( 'href' ) ).toStrictEqual( '/wiki/Foo' );
	expect( link.attributes( 'aria-label' ) ).toStrictEqual( 'Review the edit to Foo' );
	expect( wrapper.element.tagName ).not.toStrictEqual( 'A' );
	expect( wrapper.attributes( 'aria-label' ) ).toBeUndefined();
	expect( wrapper.classes() ).toContain( 'cdx-card--is-link' );
} );

test( 'opens the overlay link in the current tab by default', () => {
	const wrapper = mountCard( { url: '/wiki/Foo', overlayLink: true } );

	expect( wrapper.find( LINK_SELECTOR ).attributes( 'target' ) ).toBeUndefined();
} );

test( 'opens the overlay link in a new tab when openInNewTab is set', () => {
	const wrapper = mountCard( { url: '/wiki/Foo', overlayLink: true, openInNewTab: true } );

	expect( wrapper.find( LINK_SELECTOR ).attributes( 'target' ) ).toStrictEqual( '_blank' );
	expect( wrapper.attributes( 'target' ) ).toBeUndefined();
} );

test.each( [ false, true ] )( 'is no link without a destination, with overlayLink %s', ( overlayLink ) => {
	const wrapper = mountCard( { overlayLink } );

	expect( wrapper.element.tagName ).not.toStrictEqual( 'A' );
	expect( wrapper.find( LINK_SELECTOR ).exists() ).toStrictEqual( false );
	expect( wrapper.classes() ).not.toContain( 'cdx-card--is-link' );
} );

test( 'marks itself visited once the overlay link is clicked', async () => {
	const wrapper = mountCard( { url: '/wiki/Foo', overlayLink: true, markVisited: true } );

	expect( wrapper.classes() ).not.toContain( VISITED_CLASS );

	await clickLink( wrapper.find( LINK_SELECTOR ) );

	expect( wrapper.classes() ).toContain( VISITED_CLASS );
} );

test( 'a click on a slotted link does not mark the card visited', async () => {
	const wrapper = mountCard( { url: '/wiki/Foo', overlayLink: true, markVisited: true }, {
		meta: '<a class="test-inner-link">A user</a>'
	} );

	await wrapper.find( '.test-inner-link' ).trigger( 'click' );

	expect( wrapper.classes() ).not.toContain( VISITED_CLASS );
	expect( wrapper.emitted( 'activate' ) ).toBeUndefined();
} );

test( 'does not mark itself visited without markVisited', async () => {
	const wrapper = mountCard( { url: '/wiki/Foo' } );

	await clickLink( wrapper );

	expect( wrapper.classes() ).not.toContain( VISITED_CLASS );
} );

test( 'keeps a module class and data attribute on the rendered card', () => {
	const wrapper = mount( FeedCard, {
		attrs: {
			class: 'example-feed__card',
			'data-feedorigin': 'watchlist'
		},
		slots: { title: '<div>Title</div>' }
	} );

	expect( wrapper.classes() ).toContain( 'example-feed__card' );
	expect( wrapper.attributes( 'data-feedorigin' ) ).toStrictEqual( 'watchlist' );
} );

test( 'marks itself visited from the outside, with no click of its own', () => {
	const wrapper = mountCard( { url: '/wiki/Foo', markVisited: true, visited: true } );

	expect( wrapper.classes() ).toContain( VISITED_CLASS );
} );

test( 'ignores the visited prop without markVisited', () => {
	const wrapper = mountCard( { url: '/wiki/Foo', visited: true } );

	expect( wrapper.classes() ).not.toContain( VISITED_CLASS );
} );

test( 'hands the click on the overlay link to whoever wants to take the card over', async () => {
	const wrapper = mountCard( { url: '/wiki/Foo', overlayLink: true } );

	await clickLink( wrapper.find( LINK_SELECTOR ) );

	expect( wrapper.emitted( 'activate' ) ).toHaveLength( 1 );
	expect( wrapper.emitted( 'activate' )[ 0 ][ 0 ] ).toBeInstanceOf( Event );
} );
