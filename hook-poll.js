(function () {
  'use strict';
  var polls = document.querySelectorAll('.hook-poll');
  if (!polls.length) return;

  function selectOption(poll, target) {
    var buttons = poll.querySelectorAll('.hook-btn');
    var responses = poll.querySelectorAll('.hook-response');
    for (var i = 0; i < buttons.length; i++) {
      var on = buttons[i].getAttribute('data-target') === target;
      buttons[i].classList.toggle('is-selected', on);
      buttons[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    for (var j = 0; j < responses.length; j++) {
      responses[j].hidden = responses[j].getAttribute('data-for') !== target;
    }
    var id = poll.getAttribute('data-poll-id');
    if (id) {
      try { localStorage.setItem('pp_hook_' + id, target); } catch (e) {}
    }
  }

  for (var p = 0; p < polls.length; p++) {
    (function (poll) {
      var id = poll.getAttribute('data-poll-id');
      var buttons = poll.querySelectorAll('.hook-btn');
      for (var i = 0; i < buttons.length; i++) {
        (function (btn) {
          btn.setAttribute('aria-pressed', 'false');
          btn.addEventListener('click', function () {
            selectOption(poll, btn.getAttribute('data-target'));
          });
        })(buttons[i]);
      }
      if (id) {
        try {
          var saved = localStorage.getItem('pp_hook_' + id);
          if (saved) {
            var exists = false;
            for (var k = 0; k < buttons.length; k++) {
              if (buttons[k].getAttribute('data-target') === saved) { exists = true; break; }
            }
            if (exists) selectOption(poll, saved);
          }
        } catch (e) {}
      }
    })(polls[p]);
  }
})();
