/**
 * Whether the `pdo` ModuleGroup override is active for this page
 * load. Trusts the server's own resolution (`wgPersonalDashboardPdoActive`)
 * rather than re-deriving it from a cookie or URL param, so client and
 * server can't disagree about whether `pdo` won.
 *
 * @return {boolean}
 */
function isPdoActive() {
	return mw.config.get( 'wgPersonalDashboardPdoActive', false );
}

/**
 * Wraps a TestKitchen instrument so every send() call carries the module
 * group this page load resolved to server-side (the server stays the single
 * source of truth; nothing here recomputes it), and is suppressed entirely
 * while the `pdo` ModuleGroup override is active so dev/QA traffic never
 * contaminates analysis data. Health metrics stay overall numbers, so no
 * experiment assignment goes in; experiments are analyzed through
 * TestKitchen's own experiment events.
 *
 * @param {Object} instrument A TestKitchen instrument implementing send()
 * @return {Object} A send()-only object matching the instrument's `send()` signature
 */
function withDashboardContext( instrument ) {
	const moduleGroup = mw.config.get( 'wgPersonalDashboardModuleGroup', null );

	return {
		send( action, interactionData, contextualAttributes ) {
			if ( isPdoActive() ) {
				return;
			}
			const context = {};
			if ( moduleGroup !== null ) {
				// eslint-disable-next-line camelcase
				context.action_context = JSON.stringify( {
					// eslint-disable-next-line camelcase
					module_group: moduleGroup
				} );
			}
			instrument.send(
				action,
				Object.assign( {}, interactionData, context ),
				contextualAttributes
			);
		}
	};
}

module.exports = { withDashboardContext, isPdoActive };
