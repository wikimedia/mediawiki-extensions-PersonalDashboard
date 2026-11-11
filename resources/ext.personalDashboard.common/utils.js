const { formatRelativeTimeOrDate } = require( 'mediawiki.DateFormatter' );

// Strips HTML markup down to its plain-text content, for feed data (e.g. a
// parsed comment) that arrives as HTML but renders as text.
function stripMarkup( html ) {
	if ( !html ) {
		return '';
	}
	return new DOMParser().parseFromString( html, 'text/html' ).body.textContent;
}

// Formats a raw ISO timestamp (a feed item's `timestamp`) the same way across
// every ListCard.
function formatTimestamp( rawTimestamp ) {
	return formatRelativeTimeOrDate( new Date( Date.parse( rawTimestamp ) ) );
}

/*
 * The click a router link would act on: a primary click, unmodified, that
 * nothing has handled yet. A modifier or middle click means "open this
 * somewhere else", which is the link's own job. Mirrors vue-router's internal
 * guardEvent, which it doesn't export.
 */
function isPlainClick( event ) {
	return !event.defaultPrevented && event.button === 0 &&
		!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

module.exports = { formatTimestamp, isPlainClick, stripMarkup };
