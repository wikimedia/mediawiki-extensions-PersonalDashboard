import { afterEach, expect, test, vi } from 'vitest';
import { isPdoActive, withDashboardContext } from '/resources/ext.personalDashboard.common/dashboardContext.js';

afterEach( () => {
	mw.config.reset();
} );

test( 'send() merges a JSON action_context into a bare pageview call', () => {
	mw.config.set( 'wgPersonalDashboardModuleGroup', 'T426615' );
	const send = vi.fn();
	const instrument = withDashboardContext( { send } );

	instrument.send( 'pageview' );

	expect( send ).toHaveBeenCalledWith(
		'pageview',
		// eslint-disable-next-line camelcase
		{ action_context: JSON.stringify( { module_group: 'T426615' } ) },
		undefined
	);
} );

test( 'send() merges context into caller-supplied interactionData without dropping existing fields', () => {
	mw.config.set( 'wgPersonalDashboardModuleGroup', 'T426615' );
	const send = vi.fn();
	const instrument = withDashboardContext( { send } );
	const contextualAttributes = { page: {} };

	instrument.send(
		'click',
		// eslint-disable-next-line camelcase
		{ funnel_entry_token: 'abc123', element_friendly_name: 'Go to Recent Changes link' },
		contextualAttributes
	);

	expect( send ).toHaveBeenCalledWith(
		'click',
		{
			// eslint-disable-next-line camelcase
			funnel_entry_token: 'abc123',
			// eslint-disable-next-line camelcase
			element_friendly_name: 'Go to Recent Changes link',
			// eslint-disable-next-line camelcase
			action_context: JSON.stringify( { module_group: 'T426615' } )
		},
		contextualAttributes
	);
} );

test( 'action_context carries the default module group when unenrolled', () => {
	mw.config.set( 'wgPersonalDashboardModuleGroup', 'default' );
	const send = vi.fn();
	const instrument = withDashboardContext( { send } );

	instrument.send( 'pageview' );

	expect( send ).toHaveBeenCalledWith(
		'pageview',
		// eslint-disable-next-line camelcase
		{ action_context: JSON.stringify( { module_group: 'default' } ) },
		undefined
	);
} );

test( 'send() proceeds normally when pdo is not active (regression check)', () => {
	mw.config.set( 'wgPersonalDashboardPdoActive', false );
	const send = vi.fn();
	const instrument = withDashboardContext( { send } );

	instrument.send( 'pageview' );

	expect( send ).toHaveBeenCalledTimes( 1 );
} );

test( 'send() is suppressed when wgPersonalDashboardPdoActive is true', () => {
	mw.config.set( 'wgPersonalDashboardPdoActive', true );
	const send = vi.fn();
	const instrument = withDashboardContext( { send } );

	instrument.send( 'pageview' );

	expect( send ).not.toHaveBeenCalled();
} );

test( 'isPdoActive() reflects wgPersonalDashboardPdoActive', () => {
	mw.config.set( 'wgPersonalDashboardPdoActive', false );
	expect( isPdoActive() ).toBe( false );

	mw.config.set( 'wgPersonalDashboardPdoActive', true );
	expect( isPdoActive() ).toBe( true );
} );
