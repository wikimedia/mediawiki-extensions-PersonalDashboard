import { test, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import FocusedHeader from '/resources/ext.personalDashboard.common/components/FocusedHeader.vue';

test( 'renders a real link when backHref is set', () => {
	const wrapper = mount( FocusedHeader, {
		props: { title: 'Some Module', backHref: '/wiki/Special:PersonalDashboard' }
	} );
	const link = wrapper.find( 'a' );
	expect( link.exists() ).toBe( true );
	expect( link.attributes( 'href' ) ).toBe( '/wiki/Special:PersonalDashboard' );
	expect( link.attributes( 'aria-label' ) ).toBe( '⧼personal-dashboard-back-to-dashboard⧽' );
	expect( wrapper.findComponent( { name: 'CdxButton' } ).exists() ).toBe( false );
} );

test( 'renders a close button when backHref is empty', () => {
	const wrapper = mount( FocusedHeader, {
		props: { title: 'Some Module' }
	} );
	expect( wrapper.find( 'a' ).exists() ).toBe( false );
	expect( wrapper.findComponent( { name: 'CdxButton' } ).exists() ).toBe( true );
} );

test( 'the button branch emits back on click', async () => {
	const wrapper = mount( FocusedHeader, { props: { title: 'Some Module' } } );
	await wrapper.findComponent( { name: 'CdxButton' } ).trigger( 'click' );
	expect( wrapper.emitted( 'back' ) ).toBeTruthy();
} );

test( 'renders the title', () => {
	const wrapper = mount( FocusedHeader, { props: { title: 'Some Module' } } );
	expect( wrapper.find( '.personal-dashboard-focused-header__title' ).text() ).toBe( 'Some Module' );
} );

test( 'mints no actions slot without an id for it', () => {
	const wrapper = mount( FocusedHeader, { props: { title: 'Some Module' } } );
	expect( wrapper.find( '.personal-dashboard-focused-header__actions' ).exists() )
		.toBe( false );
} );

test( 'mints the actions slot the stand-in names, for the island to teleport into', () => {
	const wrapper = mount( FocusedHeader, {
		props: { title: 'Some Module', actionsTargetId: 'personal-dashboard-header-teleport' }
	} );
	const actions = wrapper.get( '.personal-dashboard-focused-header__actions' );
	expect( actions.attributes( 'id' ) ).toBe( 'personal-dashboard-header-teleport' );
	expect( actions.element.innerHTML ).toBe( '' );
} );

test( 'names the back arrow after the view it goes back to, where one is given', () => {
	const wrapper = mount( FocusedHeader, {
		props: { title: 'Difference', backLabel: 'Back to Review changes' }
	} );
	expect( wrapper.findComponent( { name: 'CdxButton' } ).attributes( 'aria-label' ) )
		.toBe( 'Back to Review changes' );
} );

test( 'renders the title in the heading level it is given', () => {
	const wrapper = mount( FocusedHeader, { props: { title: 'Difference', headingLevel: 'h3' } } );
	expect( wrapper.get( '.personal-dashboard-focused-header__title' ).element.tagName )
		.toBe( 'H3' );
} );

test( 'marks the header for a centered title only where asked', () => {
	const centered = 'personal-dashboard-focused-header--centered';
	expect( mount( FocusedHeader, { props: { title: 'A' } } ).classes() ).not.toContain( centered );
	expect( mount( FocusedHeader, { props: { title: 'A', centered: true } } ).classes() )
		.toContain( centered );
} );

test( 'puts the actions slot in the actions area, without an id', () => {
	const wrapper = mount( FocusedHeader, {
		props: { title: 'Some Module' },
		slots: { actions: '<button class="test-action">More</button>' }
	} );
	const actions = wrapper.get( '.personal-dashboard-focused-header__actions' );
	expect( actions.find( '.test-action' ).exists() ).toBe( true );
	expect( actions.attributes( 'id' ) ).toBeUndefined();
} );
