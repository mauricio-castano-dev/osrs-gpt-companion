"""Local GE estimates using an injected price provider."""

MAX_GE_TAX = 5_000_000
GE_TAX_RATE = 0.02
GE_TAX_THRESHOLD = 50
ALCH_CASTS_PER_HOUR = 1200
PRICE_FIELDS = ('high', 'low', 'highTime', 'lowTime', 'limit', 'highalch')


def estimate_ge_tax(sell_price):
    if type(sell_price) is not int or sell_price < GE_TAX_THRESHOLD:
        return 0
    if sell_price >= MAX_GE_TAX / GE_TAX_RATE:
        return MAX_GE_TAX
    return int(sell_price * GE_TAX_RATE)


def _pick_match(matches, item_name):
    name = item_name.casefold()
    return next((item for item in matches if str(item.get('name', '')).casefold() == name),
                matches[0] if matches else None)


def _item_id(item):
    return value if type(value := item.get('id')) is int and 1 <= value <= 99999 else None


def _prices(item):
    return {key: value if type(value := item.get(key)) is int else None for key in PRICE_FIELDS}


def resolve_nature_rune_price(ge_fn):
    match = _pick_match(ge_fn('Nature rune').get('matches') or [], 'Nature rune')
    prices = _prices(match or {})
    for key in ('high', 'low'):
        value = prices[key]
        if value is not None and value > 0:
            return value, 'observed'
    return None, 'unavailable'


def _buy_price(prices):
    return prices['high'] if prices['high'] is not None else prices['low']


def _alch_profit(prices, nature_cost):
    buy = _buy_price(prices)
    value = prices['highalch']
    return value - buy - nature_cost if None not in (value, buy, nature_cost) else None


def calculate_high_alch(ge_fn, query, nature_rune_override=None):
    result = ge_fn(query)
    if nature_rune_override is None:
        nature_cost, source = resolve_nature_rune_price(ge_fn)
    else:
        nature_cost, source = nature_rune_override, 'override'
    matches = []
    for item in (result.get('matches') or [])[:5]:
        prices = _prices(item)
        buy = _buy_price(prices)
        profit = _alch_profit(prices, nature_cost)
        cost = buy + nature_cost if None not in (buy, nature_cost) else None
        limit = prices['limit']
        matches.append({
            'id': _item_id(item), 'name': item.get('name'), **prices, 'buy_price': buy, 'profit_per_cast': profit,
            'roi_pct': round(100 * profit / cost, 1) if profit is not None and cost and cost > 0 else None,
            'profit_per_limit': profit * limit if None not in (profit, limit) else None,
            'profit_per_hour': profit * ALCH_CASTS_PER_HOUR if profit is not None else None,
            'profitable': profit is not None and profit > 0,
        })
    return {'ok': True, 'nature_rune_cost': nature_cost, 'nature_rune_source': source,
            'casts_per_hour': ALCH_CASTS_PER_HOUR, 'matches': matches,
            'truncated': bool(result.get('truncated'))}


def evaluate_watchlist(saved_items, ge_fn=None, refresh=False):
    nature_cost = resolve_nature_rune_price(ge_fn)[0] if refresh and saved_items else None
    items = []
    for row in saved_items:
        match = None
        if refresh:
            name = row['item_name']
            match = _pick_match(ge_fn(name).get('matches') or [], name)
        prices = _prices(match or {})
        high, low = prices['high'], prices['low']
        tax = estimate_ge_tax(high) if high is not None else None
        buy, sell = row['target_buy'], row['target_sell']
        items.append({
            **row, **prices, 'item_id': _item_id(match or {}), 'ge_tax': tax,
            'net_margin': high - tax - low if None not in (high, low) else None,
            'alch_profit': _alch_profit(prices, nature_cost),
            'buy_alert': None not in (buy, low) and low <= buy,
            'sell_alert': None not in (sell, high) and high >= sell,
        })
    return {'refreshed': refresh, 'nature_rune_cost': nature_cost, 'items': items}
