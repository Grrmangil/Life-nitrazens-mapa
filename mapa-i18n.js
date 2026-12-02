/*
 * LIFE-NITRAZENS map — lightweight ES/EN/PT text localisation
 * Add after the original qgis2web scripts, before </body>:
 *   <script src="./mapa-i18n.js" defer></script>
 * Switch language with ?lang=es, ?lang=en or ?lang=pt (default: es).
 * Keeps the existing GeoJSON, icons, geometry, Leaflet controls and events intact.
 */
(function () {
  'use strict';

  var langs = ['es', 'en', 'pt'];
  var requestedLang = new URLSearchParams(window.location.search).get('lang');
  var lang = langs.indexOf((requestedLang || '').toLowerCase()) >= 0
    ? requestedLang.toLowerCase() : 'es';

  document.documentElement.lang = lang;

  var dictionaries = {
    es: {
      'Buscar localidad o dirección': 'Buscar localidad o dirección',
      'Buscar localidad o direccion': 'Buscar localidad o dirección',
      'Nodos': 'Nodos',
      'Zonas piloto': 'Zonas piloto',
      'Áreas piloto': 'Áreas piloto',
      'Ubicación aproximada.': 'Ubicación aproximada.',
      'Sede de la entidad nodo.': 'Sede de la entidad nodo.',
      'Entidad responsable': 'Entidad responsable',
      'Provincia': 'Provincia',
      'Localidad': 'Localidad',
      'Buscar': 'Buscar',
      'Cerrar': 'Cerrar'
    },
    en: {
      'Buscar localidad o dirección': 'Search for a town or address',
      'Buscar localidad o direccion': 'Search for a town or address',
      'Nodos': 'Nodes',
      'Zonas piloto': 'Pilot areas',
      'Áreas piloto': 'Pilot areas',
      'Ubicación aproximada.': 'Approximate location.',
      'Sede de la entidad nodo.': 'Node organisation headquarters.',
      'Entidad responsable': 'Responsible organisation',
      'Provincia': 'Province',
      'Localidad': 'Town',
      'Buscar': 'Search',
      'Cerrar': 'Close'
    },
    pt: {
      'Buscar localidad o dirección': 'Pesquisar localidade ou endereço',
      'Buscar localidad o direccion': 'Pesquisar localidade ou endereço',
      'Nodos': 'Nós',
      'Zonas piloto': 'Áreas-piloto',
      'Áreas piloto': 'Áreas-piloto',
      'Ubicación aproximada.': 'Localização aproximada.',
      'Sede de la entidad nodo.': 'Sede da entidade responsável pelo nó.',
      'Entidad responsable': 'Entidade responsável',
      'Provincia': 'Província',
      'Localidad': 'Localidade',
      'Buscar': 'Pesquisar',
      'Cerrar': 'Fechar'
    }
  };

  // Original labels of the pilot zones stay unchanged in the GeoJSON.
  // The seven original pilot areas are kept in GeoJSON; only visible labels are translated.
  function translatePilot(name, originalNumber, originalPlace) {
    var place = originalNumber === '1' && /^Burgos$/i.test(originalPlace.trim())
      ? 'Burgos-Palencia' : originalPlace.trim();
    if (lang === 'en') return originalNumber + '. ' + place + ' pilot area';
    if (lang === 'pt') return originalNumber + '. Área-piloto ' + place;
    return originalNumber + '. Piloto ' + place;
  }

  var dictionary = dictionaries[lang];
  var keys = Object.keys(dictionary).sort(function (a, b) { return b.length - a.length; });

  function translateText(value) {
    if (!value || !value.trim()) return value;
    var previous = value;
    // Match pilot labels whether they appear as standalone tooltip text or embedded in a popup.
    value = value.replace(/\b([1-7])\.\s*Piloto\s+([^\n<>]+?)(?=\s*$|\s*\||\s*\n)/g,
      function (_, number, place) { return translatePilot(_, number, place); });
    // Some HTML elements contain only one pilot title (the usual qgis2web case).
    if (value === previous) {
      value = value.replace(/^(\s*)([1-7])\.\s*Piloto\s+(.+?)(\s*)$/,
        function (_, leading, number, place, trailing) {
          return leading + translatePilot(_, number, place) + trailing;
        });
    }

    // Replacement only at whole-word boundaries: do not modify place or entity names.
    keys.forEach(function (source) {
      var dest = dictionary[source];
      if (dest === source || value.indexOf(source) < 0) return;
      if (value.trim() === source) {
        value = value.replace(source, dest);
      } else {
        // Replace source as an independent part of a label, allowing colons and whitespace.
        var escaped = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var r = new RegExp('(^|[\\s:;|()])' + escaped + '(?=$|[\\s:;|().])', 'g');
        value = value.replace(r, function (match, prefix) { return prefix + dest; });
      }
    });
    return value;
  }

  function translateElementAttributes(element) {
    // Leaflet search widgets typically use placeholder; some controls use title or aria-label.
    ['placeholder', 'title', 'aria-label'].forEach(function (attribute) {
      if (!element.hasAttribute || !element.hasAttribute(attribute)) return;
      var oldValue = element.getAttribute(attribute);
      var newValue = translateText(oldValue);
      if (newValue !== oldValue) element.setAttribute(attribute, newValue);
    });
  }

  function translateTree(root) {
    if (!root || !document.body) return;
    if (root.nodeType === Node.TEXT_NODE) {
      var parent = root.parentElement;
      if (!parent || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE)$/i.test(parent.tagName)) return;
      var newText = translateText(root.nodeValue);
      if (newText !== root.nodeValue) root.nodeValue = newText;
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_NODE) return;
    if (root.nodeType === Node.ELEMENT_NODE) translateElementAttributes(root);
    var treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    var node;
    while ((node = treeWalker.nextNode())) {
      if (node.nodeType === Node.ELEMENT_NODE) translateElementAttributes(node);
      else if (node.nodeType === Node.TEXT_NODE) {
        var p = node.parentElement;
        if (p && !/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE)$/i.test(p.tagName)) {
          var translated = translateText(node.nodeValue);
          if (translated !== node.nodeValue) node.nodeValue = translated;
        }
      }
    }
  }

  function install() {
    translateTree(document.body);
    var observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        if (mutation.type === 'characterData') translateTree(mutation.target);
        else if (mutation.type === 'childList') mutation.addedNodes.forEach(translateTree);
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
}());
