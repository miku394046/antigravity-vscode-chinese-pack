'use strict';

/**
 * 官方插件市场描述来源验证守卫（适配本地 HTTP/HTTPS 反向代理）
 * 确保仅翻译官方与合作伙伴目录的插件描述，不误译第三方或用户自定义插件的描述文本。
 */
function installOfficialPluginDescriptionSourceCheck(descriptions) {
  var proto = window.location.protocol;
  var host = window.location.hostname;
  if ((proto !== 'https:' && proto !== 'http:') || (host !== '127.0.0.1' && host !== 'localhost')) {
    return;
  }

  function hasCatalogOrigin(origin, entry) {
    var marketplace = entry.marketplace != null ? entry.marketplace : 'antigravity-plugins-official';
    return Boolean(origin && origin.marketplace === marketplace && origin.id === marketplace + '/plugin/' + entry.plugin);
  }

  function hasInstalledOrigin(plugin, entry) {
    if (!plugin || plugin.$typeName !== 'exa.language_server_pb.Plugin' || plugin.name !== entry.plugin || plugin.isGlobal !== true) {
      return false;
    }
    return entry.builtin ? plugin.isBuiltin === true : (plugin.isBuiltin === false && hasCatalogOrigin(plugin.installedFrom, entry));
  }

  function isSettingsDescription(fiber, source, entry) {
    var row = fiber.return && fiber.return.return && fiber.return.return.return;
    var owner = row && row.return;
    var plugin = owner && owner.memoizedProps && owner.memoizedProps.plugin;
    return Boolean(
      fiber.memoizedProps && fiber.memoizedProps.children === source &&
      owner && owner.key === entry.plugin &&
      row && row.memoizedProps && row.memoizedProps.deleteTitle === 'Delete plugin' &&
      row.memoizedProps.description === source &&
      hasInstalledOrigin(plugin, entry) &&
      row.memoizedProps.path === plugin.path &&
      plugin.description === source
    );
  }

  function isCardDescription(fiber, card, source, entry) {
    if (!fiber.memoizedProps || !fiber.memoizedProps.children || !fiber.memoizedProps.children.props ||
        fiber.memoizedProps.children.props.text !== source) {
      return false;
    }
    var container = fiber.return;
    while (container && container.stateNode !== card) container = container.return;
    var owner = container && container.return;
    var props = owner && owner.memoizedProps;
    if (!props || props.description !== source || props.name !== card.getAttribute('data-card-name')) return false;

    if (card.closest('[data-testid="customizations-marketplace"]')) {
      return (props.to === '/customizations/marketplaces/$marketplace/plugins/$pluginId' ||
        props.to === '/customizations/plugins/$pluginId') && hasCatalogOrigin(props.search, entry);
    }
    if (!card.closest('[data-testid="customizations-installed"] [data-testid="customizations-installed-plugins"]')) return false;
    for (var list = owner.return; list; list = list.return) {
      var plugins = list.memoizedProps && list.memoizedProps.plugins;
      if (!Array.isArray(plugins)) continue;
      var matches = plugins.filter(function (p) { return (p && (p.path || p.name)) === owner.key; });
      var plugin = matches[0];
      return matches.length === 1 && hasInstalledOrigin(plugin, entry) && plugin.description === source &&
        (plugin.displayName || plugin.name) === props.name;
    }
    return false;
  }

  function isDetailDescription(fiber, source, entry) {
    var header = fiber.return && fiber.return.return;
    if (!fiber.memoizedProps || fiber.memoizedProps.children !== source ||
        !header || !header.memoizedProps || header.memoizedProps.description !== source) {
      return false;
    }
    for (var footer = header.sibling; footer; footer = footer.sibling) {
      var fields = footer.memoizedProps;
      if (!fields || !Object.prototype.hasOwnProperty.call(fields, 'installedPlugin') ||
          !Object.prototype.hasOwnProperty.call(fields, 'catalogEntry') ||
          !Object.prototype.hasOwnProperty.call(fields, 'pluginPreview')) {
        continue;
      }
      var plugin = fields.installedPlugin;
      if (plugin && !hasInstalledOrigin(plugin, entry)) return false;
      if (plugin && plugin.description) return plugin.description === source;
      var catalog = fields.catalogEntry;
      return Boolean(catalog && catalog.kind && catalog.kind.case === 'plugin' &&
        catalog.description === source && hasCatalogOrigin(catalog, entry));
    }
    return false;
  }

  function isFeaturedDescription(fiber, source, entry) {
    var member = fiber.return && fiber.return.return && fiber.return.return.memoizedProps && fiber.return.return.memoizedProps.member;
    return Boolean(
      fiber.memoizedProps && fiber.memoizedProps.children === source &&
      fiber.memoizedProps.title === source &&
      member && member.description === source &&
      member.item && member.item.kind && member.item.kind.case === 'plugin' &&
      member.item.description && member.item.description.trim() === source &&
      hasCatalogOrigin(member.item, entry)
    );
  }

  function hasVerifiedPluginDescription(el, source, entry) {
    var settings = el.matches('div.text-sm.text-muted-foreground.line-clamp-2.mt-1') &&
      el.closest('[data-testid="project-customizations-content"] [data-testid="workspace-customizations-view"]');
    var card = el.matches('div.text-sm.text-muted-foreground.truncate') &&
      el.closest('[data-testid="customization-card"][data-card-name]');
    var detail = el.matches('p.text-muted-foreground.leading-relaxed') && el.closest('[data-testid="plugin-detail"]');
    var featured = el.matches('p.text-muted-foreground.line-clamp-3[title]') &&
      el.closest('[data-testid="featured-carousel"] [role="tabpanel"]');
    if (!settings && !card && !detail && !featured) return false;

    var key = Object.keys(el).find(function (name) { return name.startsWith('__reactFiber$'); });
    var fiber = key && el[key];
    var verified = false;
    for (var i = 0; fiber && i < 2; i++, fiber = fiber.alternate) {
      var top = fiber;
      while (top.return) top = top.return;
      if (top.tag !== 3 || !top.stateNode || top.stateNode.current !== top) continue;
      if (fiber.stateNode !== el) return false;
      if (settings) verified = isSettingsDescription(fiber, source, entry);
      else if (card) verified = isCardDescription(fiber, card, source, entry);
      else if (featured) verified = isFeaturedDescription(fiber, source, entry);
      else verified = isDetailDescription(fiber, source, entry);
      if (!verified) return false;
    }
    return verified;
  }

  document.addEventListener('agy-localization-check-official-plugin-description', function (event) {
    var el = event.target;
    var source = event.detail;
    if (typeof source !== 'string' || !Object.prototype.hasOwnProperty.call(descriptions, source) || !el || !el.matches) {
      return;
    }
    if (hasVerifiedPluginDescription(el, source, descriptions[source])) {
      event.preventDefault();
    }
  }, true);
}

module.exports = { installOfficialPluginDescriptionSourceCheck };
