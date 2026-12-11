window.__ModuleLoader__.load({
  id: 'dsh-ad-pentest',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')
    const h = react.createElement
    const PANEL_ID = 'ad-pentest'
    const PANEL_PATH = '/ad-pentest/panel'

    function AdPentestIcon(props) {
      const size = (props && props.size) || 16
      return h('span', {
        style: {
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: size, height: size, borderRadius: 4,
          border: '1px solid currentColor', fontSize: Math.max(8, size - 7),
          fontWeight: 600, lineHeight: 1,
        },
        'aria-hidden': true,
      }, 'AD')
    }

    function AdPentestPanel() {
      return h('iframe', {
        src: PANEL_PATH,
        title: 'AD 渗透面板',
        style: { width: '100%', height: '100%', border: 0, display: 'block', background: '#0b1020' },
      })
    }

    function apply(ctx) {
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 30,
        label: 'AD 渗透',
      }, AdPentestIcon))

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
      }, AdPentestPanel))
    }

    exports.apply = apply
    exports.inject = ['slots']

    return module.exports
  },
  meta: () => ({}),
})
