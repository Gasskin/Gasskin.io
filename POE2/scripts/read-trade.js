() => {
  if (location.origin !== 'https://poe.game.qq.com' ||
      !location.pathname.startsWith('/trade2/search/poe2/')) {
    return { error: 'Not on the Tencent POE2 item search page' }
  }
  const text = node => node?.innerText?.replace(/\s+/g, ' ').trim() || ''
  const [league, mode] = [...document.querySelectorAll('.status-select')].map(text)
  const heading = text(document.querySelector('.results .row-total'))
  const items = [...document.querySelectorAll('.resultset > .row')]
    .filter(row => row.getClientRects().length && row.querySelector('.middle .item-popup'))
  if (!league || !mode || !heading.includes('正在展示') || !items.length) {
    return { error: 'Check login, filters, loading and empty state on the page', heading }
  }

  // Echo only item filters. Search criteria can be edited before resubmission.
  const filters = [...document.querySelectorAll('.filter')]
    .filter(field => field.querySelector('.filter-select.modified, input.minmax.modified'))
    .map(field => {
      const bounds = [...field.querySelectorAll('input.minmax')]
        .filter(input => input.value).map(input => input.placeholder + '=' + input.value)
      return [text(field), ...bounds].join(' ')
    })
  const rows = items.slice(0, 20).map(row => {
    const popup = row.querySelector('.middle .item-popup')
    const lines = [...popup.querySelectorAll('.item-popup__content > div')]
      .filter(el => !el.matches('.item-popup__flavour-text'))
      .map(text).filter(line => line && !line.startsWith('~'))
    const price = row.querySelector('.right .price')
    const ask = text(price?.firstElementChild)
    const quoted = ask.match(/^询价[:：]\s*(\d+(?:,\d{3})*(?:\.\d+)?)\s*×\s*(.+)$/)
    return {
      name: text(popup.querySelector('.item-popup__header')),
      lines, ask,
      amount: quoted ? Number(quoted[1].replace(/,/g, '')) : null,
      currency: quoted?.[2] || '',
      fee: text(price?.querySelector('.gold-icon')?.parentElement),
      age: text(row.querySelector('.right .info small')),
      ascending: !!price?.firstElementChild?.classList.contains('sorted-asc')
    }
  })
  return { league, mode, heading, filters, loaded: items.length, rows }
}
