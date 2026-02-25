/**
 * Wholesale Application Stepper — v3
 * Strict list matching (country, state), email + phone sanity checks,
 * address validation, PO Box warning, first/last name, additional contacts layout, draft save.
 */
(function() {
  'use strict';

  var TOTAL_STEPS = 6;
  var DRAFT_KEY = 'wholesale_app_draft';
  var _uploadedFiles = {};
  var STEP_NAMES = ['','Country & Business','Contacts','Address','Tax Information','Consent','Review & Submit'];

  var COUNTRIES = ['Afghanistan','Albania','Algeria','Andorra','Angola','Antigua and Barbuda','Argentina','Armenia','Australia','Austria','Azerbaijan','Bahamas','Bahrain','Bangladesh','Barbados','Belarus','Belgium','Belize','Benin','Bhutan','Bolivia','Bosnia and Herzegovina','Botswana','Brazil','Brunei','Bulgaria','Burkina Faso','Burundi','Cabo Verde','Cambodia','Cameroon','Canada','Central African Republic','Chad','Chile','China','Colombia','Comoros','Congo','Costa Rica','Croatia','Cuba','Cyprus','Czech Republic','Denmark','Djibouti','Dominica','Dominican Republic','Ecuador','Egypt','El Salvador','Equatorial Guinea','Eritrea','Estonia','Eswatini','Ethiopia','Fiji','Finland','France','Gabon','Gambia','Georgia','Germany','Ghana','Greece','Grenada','Guatemala','Guinea','Guinea-Bissau','Guyana','Haiti','Honduras','Hungary','Iceland','India','Indonesia','Iran','Iraq','Ireland','Israel','Italy','Jamaica','Japan','Jordan','Kazakhstan','Kenya','Kiribati','Kuwait','Kyrgyzstan','Laos','Latvia','Lebanon','Lesotho','Liberia','Libya','Liechtenstein','Lithuania','Luxembourg','Madagascar','Malawi','Malaysia','Maldives','Mali','Malta','Marshall Islands','Mauritania','Mauritius','Mexico','Micronesia','Moldova','Monaco','Mongolia','Montenegro','Morocco','Mozambique','Myanmar','Namibia','Nauru','Nepal','Netherlands','New Zealand','Nicaragua','Niger','Nigeria','North Korea','North Macedonia','Norway','Oman','Pakistan','Palau','Palestine','Panama','Papua New Guinea','Paraguay','Peru','Philippines','Poland','Portugal','Qatar','Romania','Russia','Rwanda','Saint Kitts and Nevis','Saint Lucia','Saint Vincent and the Grenadines','Samoa','San Marino','Sao Tome and Principe','Saudi Arabia','Senegal','Serbia','Seychelles','Sierra Leone','Singapore','Slovakia','Slovenia','Solomon Islands','Somalia','South Africa','South Korea','South Sudan','Spain','Sri Lanka','Sudan','Suriname','Sweden','Switzerland','Syria','Taiwan','Tajikistan','Tanzania','Thailand','Timor-Leste','Togo','Tonga','Trinidad and Tobago','Tunisia','Turkey','Turkmenistan','Tuvalu','Uganda','Ukraine','United Arab Emirates','United Kingdom','United States','Uruguay','Uzbekistan','Vanuatu','Vatican City','Venezuela','Vietnam','Yemen','Zambia','Zimbabwe'];

  var PHONE_CODES = [
    {code:'+1',label:'US / CA +1'},{code:'+52',label:'MX +52'},{code:'+44',label:'UK +44'},{code:'+33',label:'FR +33'},{code:'+49',label:'DE +49'},{code:'+34',label:'ES +34'},{code:'+39',label:'IT +39'},{code:'+81',label:'JP +81'},{code:'+86',label:'CN +86'},{code:'+91',label:'IN +91'},{code:'+61',label:'AU +61'},{code:'+55',label:'BR +55'},{code:'+82',label:'KR +82'},{code:'+7',label:'RU +7'},{code:'+971',label:'AE +971'},{code:'+966',label:'SA +966'},{code:'+353',label:'IE +353'},{code:'+31',label:'NL +31'},{code:'+46',label:'SE +46'},{code:'+41',label:'CH +41'},{code:'+47',label:'NO +47'},{code:'+48',label:'PL +48'},{code:'+351',label:'PT +351'},{code:'+65',label:'SG +65'},{code:'+63',label:'PH +63'},{code:'+64',label:'NZ +64'},{code:'+57',label:'CO +57'},{code:'+56',label:'CL +56'},{code:'+54',label:'AR +54'},{code:'+90',label:'TR +90'},{code:'+20',label:'EG +20'},{code:'+234',label:'NG +234'},{code:'+27',label:'ZA +27'},{code:'+254',label:'KE +254'},{code:'+60',label:'MY +60'},{code:'+66',label:'TH +66'},{code:'+62',label:'ID +62'},{code:'+84',label:'VN +84'},{code:'+880',label:'BD +880'},{code:'+92',label:'PK +92'}
  ];

  var US_STATES = ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','District of Columbia','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'];
  var CA_PROVINCES = ['Alberta','British Columbia','Manitoba','New Brunswick','Newfoundland and Labrador','Northwest Territories','Nova Scotia','Nunavut','Ontario','Prince Edward Island','Quebec','Saskatchewan','Yukon'];
  var MX_STATES = ['Aguascalientes','Baja California','Baja California Sur','Campeche','Chiapas','Chihuahua','Ciudad de Mexico','Coahuila','Colima','Durango','Guanajuato','Guerrero','Hidalgo','Jalisco','Mexico','Michoacan','Morelos','Nayarit','Nuevo Leon','Oaxaca','Puebla','Queretaro','Quintana Roo','San Luis Potosi','Sinaloa','Sonora','Tabasco','Tamaulipas','Tlaxcala','Veracruz','Yucatan','Zacatecas'];

  var PERSONAL_DOMAINS = ['gmail.com','yahoo.com','hotmail.com','outlook.com','aol.com','icloud.com','mail.com','protonmail.com','yandex.com','live.com','msn.com','me.com','comcast.net'];
  var PLACEHOLDER_WORDS = ['test','testing','na','n/a','none','asdf','asd','xxx','abc','temp','fake','sample','example'];

  function getStatesForCountry(c) {
    var lc = (c || '').toLowerCase();
    if (lc.indexOf('united states') !== -1) return US_STATES;
    if (lc.indexOf('canada') !== -1) return CA_PROVINCES;
    if (lc.indexOf('mexico') !== -1) return MX_STATES;
    return null;
  }
  function getDefaultPhoneCode(c) {
    var lc = (c || '').toLowerCase();
    if (lc.indexOf('united states') !== -1 || lc.indexOf('canada') !== -1) return '+1';
    if (lc.indexOf('mexico') !== -1) return '+52';
    if (lc.indexOf('united kingdom') !== -1) return '+44';
    if (lc.indexOf('australia') !== -1) return '+61';
    return '+1';
  }

  /* ============================== VALIDATION HELPERS ============================== */

  function validateEmail(email) {
    var e = (email || '').trim().toLowerCase();
    if (!e) return { valid: false, error: 'Email is required.' };
    var parts = e.split('@');
    if (parts.length !== 2) return { valid: false, error: 'Email must contain exactly one @.' };
    var local = parts[0], domain = parts[1];
    if (!local) return { valid: false, error: 'Missing name before @.' };
    if (e.indexOf(' ') !== -1) return { valid: false, error: 'Email cannot contain spaces.' };
    if (!domain || domain.indexOf('.') === -1) return { valid: false, error: 'Domain must contain a dot (e.g. company.com).' };
    if (domain.charAt(0) === '.' || domain.charAt(domain.length - 1) === '.') return { valid: false, error: 'Domain cannot start or end with a dot.' };
    if (domain.indexOf('..') !== -1) return { valid: false, error: 'Domain cannot have consecutive dots.' };
    // Warn (not block) for personal emails
    var warn = '';
    if (PERSONAL_DOMAINS.indexOf(domain) !== -1) {
      warn = 'Tip: A business email is preferred for wholesale applications.';
    }
    return { valid: true, warn: warn };
  }

  function validatePhone(phone, code) {
    var raw = (phone || '').trim();
    // Strip formatting: spaces, dashes, dots, parens
    var cleaned = raw.replace(/[\s\-\.\(\)]/g, '');
    // Normalize 00 prefix to +
    if (cleaned.indexOf('00') === 0) cleaned = '+' + cleaned.substring(2);
    // If user typed country code in the number field, strip it
    var c = (code || '').trim();
    if (c && cleaned.indexOf(c) === 0) cleaned = cleaned.substring(c.length);
    // Now cleaned should be digits only
    var digitsOnly = cleaned.replace(/[^0-9]/g, '');
    if (!digitsOnly) return { valid: false, error: 'Phone number is required.' };
    if (digitsOnly.length < 7) return { valid: false, error: 'Phone number is too short (min 7 digits).' };
    if (digitsOnly.length > 15) return { valid: false, error: 'Phone number is too long (max 15 digits).' };
    if (/[a-zA-Z]/.test(raw)) return { valid: false, error: 'Phone number cannot contain letters.' };
    // Reject all-same-digit patterns
    if (/^(\d)\1+$/.test(digitsOnly)) return { valid: false, error: 'Please enter a valid phone number.' };
    return { valid: true };
  }

  function validateAddress1(val) {
    var v = normalizeText(val);
    if (!v) return { valid: false, error: 'Address is required.' };
    if (v.length < 5) return { valid: false, error: 'Address is too short (min 5 characters).' };
    if (v.length > 120) return { valid: false, error: 'Address is too long (max 120 characters).' };
    if (!/[a-zA-Z0-9]/.test(v)) return { valid: false, error: 'Address must contain letters or numbers.' };
    if (isPlaceholder(v)) return { valid: false, error: 'Please enter a real address.' };
    return { valid: true };
  }

  function validateCity(val) {
    var v = normalizeText(val);
    if (!v) return { valid: false, error: 'City is required.' };
    if (v.length < 2) return { valid: false, error: 'City name is too short.' };
    if (isPlaceholder(v)) return { valid: false, error: 'Please enter a real city name.' };
    return { valid: true };
  }

  function validateZip(val, country) {
    var v = (val || '').trim();
    if (!v) return { valid: false, error: 'Postal/ZIP code is required.' };
    var c = (country || '').toLowerCase();
    // Country-specific patterns
    if (c.indexOf('united states') !== -1) {
      if (!/^\d{5}(-\d{4})?$/.test(v)) return { valid: false, error: 'US ZIP must be 5 digits (or ZIP+4, e.g. 12345-6789).' };
    } else if (c.indexOf('canada') !== -1) {
      if (!/^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/.test(v)) return { valid: false, error: 'Canadian postal code format: A1A 1A1.' };
    } else if (c.indexOf('mexico') !== -1) {
      if (!/^\d{5}$/.test(v)) return { valid: false, error: 'Mexican postal code must be 5 digits.' };
    } else {
      // Universal: 3-10 chars, letters/numbers/spaces/hyphens
      if (!/^[A-Za-z0-9\s\-]{3,10}$/.test(v)) return { valid: false, error: 'Postal code: 3-10 characters (letters, numbers, spaces, hyphens).' };
    }
    return { valid: true };
  }

  function checkPOBox(addr1, addr2) {
    var combined = ((addr1 || '') + ' ' + (addr2 || '')).toLowerCase();
    var patterns = ['po box', 'p.o. box', 'p.o box', 'po. box', 'post office box', 'pobox', 'packstation'];
    for (var i = 0; i < patterns.length; i++) {
      if (combined.indexOf(patterns[i]) !== -1) return true;
    }
    return false;
  }

  function normalizeText(s) {
    return (s || '').trim().replace(/\s{2,}/g, ' ');
  }
  function isPlaceholder(s) {
    var lower = s.toLowerCase().replace(/[^a-z]/g, '');
    return PLACEHOLDER_WORDS.indexOf(lower) !== -1;
  }

  function setFieldError(wrap, msg) {
    wrap.classList.add('is-error');
    var ex = wrap.querySelector('.wholesale-field-error');
    if (ex) ex.textContent = msg;
    else { var e = document.createElement('span'); e.className = 'wholesale-field-error'; e.textContent = msg; wrap.appendChild(e); }
  }
  function setFieldWarn(wrap, msg) {
    var ex = wrap.querySelector('.wholesale-field-warn');
    if (msg) {
      if (ex) ex.textContent = msg;
      else { var w = document.createElement('span'); w.className = 'wholesale-field-warn'; w.textContent = msg; wrap.appendChild(w); }
    } else {
      if (ex) ex.remove();
    }
  }
  function clearFieldError(wrap) {
    wrap.classList.remove('is-error');
    var ex = wrap.querySelector('.wholesale-field-error');
    if (ex) ex.remove();
  }

  /* ============================== INIT ============================== */
  function init(container) {
    if (!container) return;
    var sid = container.dataset.sectionId;
    if (!sid) return;

    var progressFill = document.getElementById('wholesale-progress-fill-' + sid);
    var progressPct = document.getElementById('wholesale-progress-pct-' + sid);
    var progressBar = container.querySelector('.wholesale-stepper__progress-bar');
    var stepInfo = document.getElementById('wholesale-step-info-' + sid);
    var panels = container.querySelectorAll('.wholesale-panel');
    var form = document.getElementById('wholesale-form-' + sid);
    var draftNote = document.getElementById('wholesale-draft-note-' + sid);
    var configEl = document.getElementById('wholesale-config-' + sid);
    var config = configEl ? JSON.parse(configEl.textContent) : {};
    var state = { currentStep: 1, selectedCountry: '', submitting: false };
    if (!_uploadedFiles[sid]) _uploadedFiles[sid] = {};

    function setStep(step) {
      if (step < 1 || step > TOTAL_STEPS) return;
      var prev = state.currentStep;
      state.currentStep = step;
      panels.forEach(function(p) {
        var n = parseInt(p.dataset.panel, 10);
        if (n === step) { p.hidden = false; p.style.animation = 'none'; p.offsetHeight; p.style.animation = ''; }
        else p.hidden = true;
      });
      var pct = Math.round((step / TOTAL_STEPS) * 100);
      if (progressFill) progressFill.style.width = pct + '%';
      if (progressPct) progressPct.textContent = pct + '%';
      if (progressBar) progressBar.setAttribute('aria-valuenow', pct);
      if (stepInfo) stepInfo.innerHTML = 'Step <strong>' + step + ' of ' + TOTAL_STEPS + '</strong>: ' + STEP_NAMES[step];
      if (step === 3) prefillShippingCountry(container, sid);
      if (step === 4) updateTaxSections(container, sid);
      if (step === TOTAL_STEPS) buildReview(container, sid);
      if (prev !== step) {
        var pw = container.querySelector('.wholesale-stepper__progress-wrap');
        if (pw) pw.scrollIntoView({ behavior: 'smooth', block: 'start' });
        saveDraft(form, sid, draftNote);
      }
    }

    container.addEventListener('click', function(e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      e.preventDefault();
      if (btn.getAttribute('data-action') === 'next') {
        if (state.currentStep < TOTAL_STEPS && !validatePanel(container, sid, state.currentStep)) return;
        setStep(state.currentStep + 1);
      } else if (btn.getAttribute('data-action') === 'back') {
        setStep(state.currentStep - 1);
      }
    });

    form.addEventListener('submit', function(e) {
      e.preventDefault();
      if (!validatePanel(container, sid, state.currentStep)) return;
      if (state.submitting) return;
      var submitBtn = document.getElementById('wholesale-submit-' + sid);
      var data = getFormData(form, sid);

      // Attach uploaded file info
      var uploads = _uploadedFiles[sid] || {};
      var documents = [];
      var taxCertUrls = [];
      var businessDocUrls = [];
      for (var key in uploads) {
        if (!uploads.hasOwnProperty(key)) continue;
        var f = uploads[key];
        documents.push({ type: key, name: f.name, url: f.url });
        if (f.category === 'tax') taxCertUrls.push(f.url);
        else if (f.category === 'business') businessDocUrls.push(f.url);
      }
      data.documents = documents;
      data.tax_cert_urls = taxCertUrls;
      data.business_doc_urls = businessDocUrls;

      // Collect additional contacts into a structured array
      var additionalContacts = [];
      var ci2 = 1;
      while (data['contact_' + ci2 + '_first_name'] !== undefined || data['contact_' + ci2 + '_email'] !== undefined) {
        var ac = { first_name: data['contact_' + ci2 + '_first_name'] || '', last_name: data['contact_' + ci2 + '_last_name'] || '', email: data['contact_' + ci2 + '_email'] || '', phone_code: data['contact_' + ci2 + '_phone_code'] || '', phone: data['contact_' + ci2 + '_phone'] || '', role: data['contact_' + ci2 + '_role'] || '' };
        if (ac.first_name || ac.email) additionalContacts.push(ac);
        ci2++;
      }
      data.additional_contacts = additionalContacts;

      function showConfirmation() {
        clearDraft(sid);
        form.hidden = true;
        var confirmEl = document.getElementById('wholesale-confirm-' + sid);
        if (confirmEl) confirmEl.hidden = false;
        if (progressFill) progressFill.style.width = '100%';
        if (progressPct) progressPct.textContent = '100%';
        if (progressBar) progressBar.setAttribute('aria-valuenow', 100);
        if (stepInfo) stepInfo.innerHTML = '<strong>Complete</strong> \u2014 Application Submitted';
        if (draftNote) draftNote.textContent = '';
        var pw = container.querySelector('.wholesale-stepper__progress-wrap');
        if (pw) pw.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      if (!config.submitEndpoint) {
        console.log('Wholesale application (no endpoint configured):', data);
        showConfirmation();
        return;
      }

      state.submitting = true;
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'SUBMITTING...'; }

      fetch(config.submitEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })
      .then(function(res) { if (!res.ok) throw new Error('Server error ' + res.status); return res.json(); })
      .then(function(result) {
        if (result.success) { showConfirmation(); }
        else { throw new Error(result.error || 'Submission failed'); }
      })
      .catch(function(err) {
        state.submitting = false;
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'SUBMIT APPLICATION'; }
        var errDiv = form.querySelector('.wholesale-submit-error');
        if (!errDiv) {
          errDiv = document.createElement('div');
          errDiv.className = 'wholesale-submit-error';
          if (submitBtn) submitBtn.parentNode.insertBefore(errDiv, submitBtn);
        }
        errDiv.textContent = 'Failed to submit. Please check your connection and try again.';
        console.error('Submit error:', err);
      });
    });

    // Business type Other toggle
    var btSel = document.getElementById('wholesale-business-type-' + sid);
    var btOW = document.getElementById('wholesale-business-type-other-wrap-' + sid);
    if (btSel && btOW) btSel.addEventListener('change', function() { btOW.hidden = btSel.value !== 'other'; });

    // Referral Other toggle
    var refSel = document.getElementById('wholesale-referral-' + sid);
    var refOW = document.getElementById('wholesale-referral-other-wrap-' + sid);
    if (refSel && refOW) refSel.addEventListener('change', function() { refOW.hidden = refSel.value !== 'other'; });

    // PO Box live detection
    var addr1 = document.getElementById('wholesale-address1-' + sid);
    var addr2 = document.getElementById('wholesale-address2-' + sid);
    var poWarn = document.getElementById('wholesale-pobox-warn-' + sid);
    function checkPO() { if (poWarn) poWarn.hidden = !checkPOBox(addr1 ? addr1.value : '', addr2 ? addr2.value : ''); }
    if (addr1) addr1.addEventListener('input', checkPO);
    if (addr2) addr2.addEventListener('input', checkPO);

    // Tax-exempt toggle (US only)
    initTaxExemptToggle(container, sid);

    initCountryDropdown(container, sid, state);
    initPhoneCodeDropdowns(container, sid);
    initFileUploads(container, sid, config);
    initAdditionalContacts(container, sid);
    restoreDraft(form, sid, draftNote, state);
    setStep(state.currentStep);

    form.addEventListener('input', function() { saveDraftDebounced(form, sid, draftNote); });
    form.addEventListener('change', function() { saveDraft(form, sid, draftNote); });
  }

  /* ============================== VALIDATION ============================== */
  function validatePanel(container, sid, step) {
    var panel = container.querySelector('.wholesale-panel[data-panel="' + step + '"]');
    if (!panel) return true;
    var valid = true;

    // Required fields
    panel.querySelectorAll('[data-required]').forEach(function(field) {
      var wrap = field.closest('.wholesale-field');
      if (!wrap) return;
      if (wrap.closest('[hidden]')) { clearFieldError(wrap); return; }
      var filled = (field.type === 'checkbox') ? field.checked : !!(field.value && field.value.trim());
      if (field.type === 'file') filled = field.files && field.files.length > 0;
      if (!filled) { setFieldError(wrap, 'This field is required.'); valid = false; }
      else clearFieldError(wrap);
    });

    // Step 1: strict country match + strict state match + business type Other
    if (step === 1) {
      // Country must match list
      var ci = document.getElementById('wholesale-country-' + sid);
      if (ci) {
        var cv = ci.value.trim();
        var matched = COUNTRIES.some(function(c) { return c.toLowerCase() === cv.toLowerCase(); });
        var cw = ci.closest('.wholesale-field');
        if (!matched) { if (cw) setFieldError(cw, 'Please select a country from the list.'); valid = false; }
        else if (cw) clearFieldError(cw);
      }
      // State of registration must match list (if exists)
      var sr = document.getElementById('wholesale-state-reg-' + sid);
      if (sr) {
        var states = getStatesForCountry(ci ? ci.value : '');
        if (states) {
          var sv = sr.value.trim();
          var sm = states.some(function(s) { return s.toLowerCase() === sv.toLowerCase(); });
          var sw = sr.closest('.wholesale-field');
          if (!sm) { if (sw) setFieldError(sw, 'Please select a state/province from the list.'); valid = false; }
          else if (sw) clearFieldError(sw);
        }
      }
      // Business type Other
      var bts = document.getElementById('wholesale-business-type-' + sid);
      var bto = document.getElementById('wholesale-business-type-other-' + sid);
      if (bts && bts.value === 'other' && bto && !bto.value.trim()) {
        var bw = bto.closest('.wholesale-field');
        if (bw) { setFieldError(bw, 'Please specify your business type.'); valid = false; }
      }
    }

    // Step 2: email + phone sanity
    if (step === 2) {
      var emailEl = document.getElementById('wholesale-contact-email-' + sid);
      if (emailEl) {
        var er = validateEmail(emailEl.value);
        var ew = emailEl.closest('.wholesale-field');
        if (!er.valid) { if (ew) setFieldError(ew, er.error); valid = false; }
        else { if (ew) { clearFieldError(ew); setFieldWarn(ew, er.warn || ''); } }
      }
      var phoneEl = document.getElementById('wholesale-contact-phone-' + sid);
      var phoneCode = document.getElementById('wholesale-contact-phone-code-' + sid);
      if (phoneEl) {
        var pr = validatePhone(phoneEl.value, phoneCode ? phoneCode.value : '');
        var pw2 = phoneEl.closest('.wholesale-field');
        if (!pr.valid) { if (pw2) setFieldError(pw2, pr.error); valid = false; }
        else if (pw2) clearFieldError(pw2);
      }
    }

    // Step 3: address sanity + state match + zip
    if (step === 3) {
      var a1 = document.getElementById('wholesale-address1-' + sid);
      if (a1) { var ar = validateAddress1(a1.value); var aw = a1.closest('.wholesale-field'); if (!ar.valid) { if (aw) setFieldError(aw, ar.error); valid = false; } else if (aw) clearFieldError(aw); }

      var cityEl = document.getElementById('wholesale-city-' + sid);
      if (cityEl) { var cr = validateCity(cityEl.value); var cwrap = cityEl.closest('.wholesale-field'); if (!cr.valid) { if (cwrap) setFieldError(cwrap, cr.error); valid = false; } else if (cwrap) clearFieldError(cwrap); }

      // State match for step 3
      var provEl = document.getElementById('wholesale-province-' + sid);
      var shipCountry = document.getElementById('wholesale-shipping-country-' + sid);
      if (provEl && shipCountry) {
        var st3 = getStatesForCountry(shipCountry.value);
        if (st3) {
          var pv = provEl.value.trim();
          var pm = st3.some(function(s) { return s.toLowerCase() === pv.toLowerCase(); });
          var pw3 = provEl.closest('.wholesale-field');
          if (!pm) { if (pw3) setFieldError(pw3, 'Please select a state/province from the list.'); valid = false; }
          else if (pw3) clearFieldError(pw3);
        }
      }

      var zipEl = document.getElementById('wholesale-zip-' + sid);
      if (zipEl && shipCountry) {
        var zr = validateZip(zipEl.value, shipCountry.value);
        var zw = zipEl.closest('.wholesale-field');
        if (!zr.valid) { if (zw) setFieldError(zw, zr.error); valid = false; }
        else if (zw) clearFieldError(zw);
      }
    }

    return valid;
  }

  /* ============================== SHIPPING COUNTRY PRE-FILL ============================== */
  function prefillShippingCountry(container, sid) {
    var ci = document.getElementById('wholesale-country-' + sid);
    var sc = document.getElementById('wholesale-shipping-country-' + sid);
    if (ci && sc && !sc.value) sc.value = ci.value;
    updateStateList(container, sid, ci ? ci.value : '');
  }

  /* ============================== TAX SECTIONS (US vs INTL) ============================== */
  function updateTaxSections(container, sid) {
    var ci = document.getElementById('wholesale-country-' + sid);
    var country = ci ? ci.value.trim().toLowerCase() : '';
    var isUS = country.indexOf('united states') !== -1;
    var usSection = document.getElementById('wholesale-tax-exempt-section-' + sid);
    var intlSection = document.getElementById('wholesale-tax-intl-section-' + sid);
    if (usSection) usSection.hidden = !isUS;
    if (intlSection) intlSection.hidden = isUS;
    var subtitle = document.getElementById('wholesale-tax-subtitle-' + sid);
    if (subtitle) {
      subtitle.textContent = isUS
        ? 'If you are a reseller or nonprofit, you may qualify for tax-exempt status.'
        : 'Optionally provide your tax ID or business registration documents.';
    }
  }

  function initTaxExemptToggle(container, sid) {
    var sel = document.getElementById('wholesale-tax-exempt-' + sid);
    var resellerFields = document.getElementById('wholesale-reseller-fields-' + sid);
    var nonprofitFields = document.getElementById('wholesale-nonprofit-fields-' + sid);
    var noExemptMsg = document.getElementById('wholesale-no-exempt-msg-' + sid);
    if (!sel) return;
    sel.addEventListener('change', function() {
      var v = sel.value;
      if (resellerFields) resellerFields.hidden = v !== 'reseller';
      if (nonprofitFields) nonprofitFields.hidden = v !== 'nonprofit';
      if (noExemptMsg) noExemptMsg.hidden = v !== 'no';
    });
  }

  /* ============================== COUNTRY DROPDOWN ============================== */
  function initCountryDropdown(container, sid, state) {
    var input = document.getElementById('wholesale-country-' + sid);
    var hidden = document.getElementById('wholesale-country-hidden-' + sid);
    var listEl = document.getElementById('wholesale-country-list-' + sid);
    var countryFields = document.getElementById('wholesale-country-fields-' + sid);
    if (!input || !listEl) return;

    function render(filter) {
      var q = (filter || '').toLowerCase();
      var items = COUNTRIES.filter(function(c) { return c.toLowerCase().indexOf(q) !== -1; }).slice(0, 50);
      listEl.innerHTML = items.map(function(c) { return '<li role="option" data-value="' + esc(c) + '">' + esc(c) + '</li>'; }).join('');
      listEl.setAttribute('aria-hidden', items.length ? 'false' : 'true');
    }
    function select(name) {
      input.value = name;
      if (hidden) hidden.value = name;
      state.selectedCountry = name;
      listEl.setAttribute('aria-hidden', 'true');
      listEl.innerHTML = '';
      renderCountryFields(countryFields, sid, name);
      var code = getDefaultPhoneCode(name);
      container.querySelectorAll('.wholesale-input--phone-code').forEach(function(el) { el.value = code; });
      // Clear shipping country so it gets re-prefilled
      var sc = document.getElementById('wholesale-shipping-country-' + sid);
      if (sc) sc.value = '';
    }
    input.addEventListener('focus', function() { render(input.value); });
    input.addEventListener('input', function() { render(input.value); });
    input.addEventListener('keydown', function(e) { if (e.key === 'Escape') listEl.setAttribute('aria-hidden', 'true'); });
    listEl.addEventListener('click', function(e) { var li = e.target.closest('li[data-value]'); if (li) select(li.dataset.value); });
    document.addEventListener('click', function(e) { if (!container.contains(e.target)) listEl.setAttribute('aria-hidden', 'true'); });
  }

  /* ============================== COUNTRY-SPECIFIC FIELDS ============================== */
  function renderCountryFields(wrap, sid, country) {
    if (!wrap) return;
    var c = (country || '').toLowerCase();
    var html = '';
    var states = getStatesForCountry(country);
    if (states) {
      html = '<div class="wholesale-field"><label for="wholesale-state-reg-' + sid + '">State / Province of Registration <span class="req">*</span></label><div class="wholesale-state-wrap"><input type="text" id="wholesale-state-reg-' + sid + '" name="state_of_registration" class="wholesale-input wholesale-input--search" placeholder="Type to search..." autocomplete="off" data-required><ul class="wholesale-state-list" id="wholesale-state-reg-list-' + sid + '" role="listbox" aria-hidden="true"></ul></div></div>';
    }
    if (c.indexOf('mexico') !== -1) {
      html += '<div class="wholesale-fields wholesale-fields--grid"><div class="wholesale-field"><label for="wholesale-razon-' + sid + '">Razon Social</label><input type="text" id="wholesale-razon-' + sid + '" name="razon_social" class="wholesale-input" placeholder="Razon Social"></div><div class="wholesale-field"><label for="wholesale-regimen-' + sid + '">Regimen Fiscal</label><select id="wholesale-regimen-' + sid + '" name="regimen_fiscal" class="wholesale-select"><option value="">Select...</option><option value="601">601 - General de Ley Personas Morales</option><option value="603">603 - Personas Morales con fines no lucrativos</option><option value="606">606 - Arrendamiento</option><option value="612">612 - Personas Fisicas con Actividades Empresariales</option></select></div></div>';
    }
    wrap.innerHTML = html;
    var sri = document.getElementById('wholesale-state-reg-' + sid);
    var srl = document.getElementById('wholesale-state-reg-list-' + sid);
    if (sri && srl && states) initSearchableList(sri, srl, states);
  }

  /* ============================== STATE DROPDOWN (STEP 3) ============================== */
  function updateStateList(container, sid, country) {
    var input = document.getElementById('wholesale-province-' + sid);
    var listEl = document.getElementById('wholesale-province-list-' + sid);
    if (!input || !listEl) return;
    var states = getStatesForCountry(country);
    if (states) initSearchableList(input, listEl, states);
    else listEl.setAttribute('aria-hidden', 'true');
  }

  /* ============================== SEARCHABLE LIST ============================== */
  function initSearchableList(input, listEl, items) {
    function render(filter) {
      var q = (filter || '').toLowerCase();
      var filtered = items.filter(function(s) { return s.toLowerCase().indexOf(q) !== -1; });
      listEl.innerHTML = filtered.map(function(s) { return '<li role="option" data-value="' + esc(s) + '">' + esc(s) + '</li>'; }).join('');
      listEl.setAttribute('aria-hidden', filtered.length ? 'false' : 'true');
    }
    function select(val) { input.value = val; listEl.setAttribute('aria-hidden', 'true'); listEl.innerHTML = ''; }
    var ni = input.cloneNode(true);
    input.parentNode.replaceChild(ni, input);
    ni.addEventListener('focus', function() { render(ni.value); });
    ni.addEventListener('input', function() { render(ni.value); });
    ni.addEventListener('keydown', function(e) { if (e.key === 'Escape') listEl.setAttribute('aria-hidden', 'true'); });
    listEl.addEventListener('click', function(e) { var li = e.target.closest('li[data-value]'); if (li) select(li.dataset.value); });
    document.addEventListener('click', function(e) { if (e.target !== ni && !listEl.contains(e.target)) listEl.setAttribute('aria-hidden', 'true'); });
  }

  /* ============================== PHONE CODE DROPDOWNS ============================== */
  function initPhoneCodeDropdowns(container, sid) {
    container.querySelectorAll('.wholesale-phone-code-wrap').forEach(function(wrap) {
      var input = wrap.querySelector('.wholesale-input--phone-code');
      var listEl = wrap.querySelector('.wholesale-phone-code-list');
      if (!input || !listEl) return;
      function render(f) {
        var q = (f || '').toLowerCase();
        var items = PHONE_CODES.filter(function(p) { return p.label.toLowerCase().indexOf(q) !== -1 || p.code.indexOf(q) !== -1; });
        listEl.innerHTML = items.map(function(p) { return '<li role="option" data-value="' + p.code + '">' + esc(p.label) + '</li>'; }).join('');
        listEl.setAttribute('aria-hidden', items.length ? 'false' : 'true');
      }
      function select(code) { input.value = code; listEl.setAttribute('aria-hidden', 'true'); }
      input.addEventListener('focus', function() { render(''); });
      input.addEventListener('input', function() { render(input.value); });
      input.addEventListener('keydown', function(e) { if (e.key === 'Escape') listEl.setAttribute('aria-hidden', 'true'); });
      listEl.addEventListener('click', function(e) { var li = e.target.closest('li[data-value]'); if (li) select(li.dataset.value); });
      document.addEventListener('click', function(e) { if (!wrap.contains(e.target)) listEl.setAttribute('aria-hidden', 'true'); });
    });
  }

  /* ============================== FILE UPLOADS ============================== */
  function initFileUploads(container, sid, config) {
    var FILE_MAP = [
      { inputId: 'wholesale-tax-cert-', nameId: 'wholesale-tax-cert-name-', key: 'tax_certificate', category: 'tax' },
      { inputId: 'wholesale-nonprofit-doc-', nameId: 'wholesale-nonprofit-doc-name-', key: 'nonprofit_document', category: 'business' },
      { inputId: 'wholesale-intl-doc-', nameId: 'wholesale-intl-doc-name-', key: 'intl_document', category: 'business' },
      { inputId: 'wholesale-extra-doc-', nameId: 'wholesale-extra-doc-name-', key: 'extra_document', category: 'business' }
    ];
    FILE_MAP.forEach(function(fm) {
      var fileInput = document.getElementById(fm.inputId + sid);
      var nameSpan = document.getElementById(fm.nameId + sid);
      if (!fileInput || !nameSpan) return;
      fileInput.addEventListener('change', function() {
        var file = fileInput.files && fileInput.files[0];
        if (!file) {
          nameSpan.textContent = 'No file chosen';
          nameSpan.className = 'wholesale-file-name';
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          nameSpan.textContent = 'File too large (max 10 MB)';
          nameSpan.className = 'wholesale-file-name wholesale-file-name--error';
          return;
        }
        if (!config.presignEndpoint) {
          nameSpan.textContent = file.name;
          nameSpan.className = 'wholesale-file-name';
          return;
        }
        nameSpan.textContent = 'Uploading ' + file.name + '\u2026';
        nameSpan.className = 'wholesale-file-name wholesale-file-name--uploading';
        var companyName = '';
        var bnEl = container.querySelector('[name="business_name"]');
        if (bnEl) companyName = bnEl.value;
        uploadFileToS3(file, companyName, config.presignEndpoint)
          .then(function(fileUrl) {
            _uploadedFiles[sid][fm.key] = { url: fileUrl, name: file.name, category: fm.category };
            nameSpan.textContent = file.name + ' \u2713';
            nameSpan.className = 'wholesale-file-name wholesale-file-name--success';
          })
          .catch(function(err) {
            nameSpan.textContent = 'Upload failed \u2014 please try again';
            nameSpan.className = 'wholesale-file-name wholesale-file-name--error';
            console.error('File upload error:', err);
          });
      });
    });
  }

  function uploadFileToS3(file, companyName, endpoint) {
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename: file.name, contentType: file.type || 'application/octet-stream', companyName: companyName })
    })
    .then(function(res) { if (!res.ok) throw new Error('Presign failed'); return res.json(); })
    .then(function(data) {
      return fetch(data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type || 'application/octet-stream' }, body: file })
        .then(function(putRes) { if (!putRes.ok) throw new Error('S3 upload failed'); return data.fileUrl; });
    });
  }

  /* ============================== ADDITIONAL CONTACTS ============================== */
  function initAdditionalContacts(container, sid) {
    var addBtn = document.getElementById('wholesale-add-contact-' + sid);
    var list = document.getElementById('wholesale-additional-contacts-' + sid);
    if (!addBtn || !list) return;
    var idx = 0;
    addBtn.addEventListener('click', function() {
      idx++;
      var b = document.createElement('div');
      b.className = 'wholesale-contact-block';
      b.innerHTML =
        '<div class="wholesale-contact-block__header"><span class="wholesale-contact-block__title">Contact ' + (idx + 1) + '</span><button type="button" class="wholesale-contact-block__remove" aria-label="Remove">&times;</button></div>' +
        '<div class="wholesale-fields">' +
          '<div class="wholesale-fields wholesale-fields--grid">' +
            '<div class="wholesale-field"><label>First Name</label><input type="text" name="contact_' + idx + '_first_name" class="wholesale-input" placeholder="First name"></div>' +
            '<div class="wholesale-field"><label>Last Name</label><input type="text" name="contact_' + idx + '_last_name" class="wholesale-input" placeholder="Last name"></div>' +
          '</div>' +
          '<div class="wholesale-fields wholesale-fields--grid">' +
            '<div class="wholesale-field"><label>Email</label><input type="email" name="contact_' + idx + '_email" class="wholesale-input" placeholder="email@company.com"></div>' +
            '<div class="wholesale-field"><label>Phone</label><div class="wholesale-phone-wrap"><div class="wholesale-phone-code-wrap"><input type="text" name="contact_' + idx + '_phone_code" class="wholesale-input wholesale-input--phone-code" value="+1" autocomplete="off"><ul class="wholesale-phone-code-list" aria-hidden="true"></ul></div><input type="tel" name="contact_' + idx + '_phone" class="wholesale-input wholesale-input--phone-num" placeholder="555 000 0000"></div></div>' +
          '</div>' +
          '<div class="wholesale-field"><label>Job Title / Role</label><input type="text" name="contact_' + idx + '_role" class="wholesale-input" placeholder="e.g. Purchasing, AP"></div>' +
        '</div>';
      b.querySelector('.wholesale-contact-block__remove').addEventListener('click', function() { b.remove(); });
      list.appendChild(b);
      initPhoneCodeDropdowns(b, sid);
    });
  }

  /* ============================== FORM DATA ============================== */
  function getFormData(formEl, sid) {
    var o = {};
    formEl.querySelectorAll('input, select, textarea').forEach(function(el) {
      var name = el.name; if (!name) return;
      if (el.type === 'checkbox') o[name] = el.checked ? 'Yes' : '';
      else if (el.type === 'file') o[name] = el.files && el.files[0] ? el.files[0].name : '';
      else o[name] = el.value || '';
    });
    var ci = document.getElementById('wholesale-country-' + sid);
    if (ci) o.country = ci.value.trim() || o.country;
    return o;
  }

  /* ============================== REVIEW ============================== */
  function buildReview(container, sid) {
    var re = document.getElementById('wholesale-review-' + sid);
    var fe = document.getElementById('wholesale-form-' + sid);
    if (!re || !fe) return;
    var d = getFormData(fe, sid);
    var bt = d.business_type === 'other' ? (d.business_type_other || 'Other') : (d.business_type || '');
    var ref = d.referral_source === 'other' ? (d.referral_source_other || 'Other') : (d.referral_source || '');
    var contactName = [d.contact_first_name, d.contact_last_name].filter(Boolean).join(' ');
    var html = '';
    html += rs('Country & Business', [rw('Country', d.country), rw('State of registration', d.state_of_registration), rw('Business name', d.business_name), rw('Business type', bt), rw('Website', d.website), rw('Social media', d.social_media), rw('How heard about us', ref)]);
    html += rs('Primary Contact', [rw('Name', contactName), rw('Email', d.contact_email), rw('Phone', (d.contact_phone_code || '') + ' ' + (d.contact_phone || '')), rw('Title', d.contact_title)]);
    html += rs('Address', [rw('Country', d.shipping_country), rw('Address', [d.address1, d.address2].filter(Boolean).join(', ')), rw('City / State / ZIP', [d.city, d.province, d.zip].filter(Boolean).join(', '))]);
    // Tax section review — varies by US exempt type vs intl
    var taxRows = [];
    var uploads = _uploadedFiles[sid] || {};
    if (d.tax_exempt_type === 'reseller') {
      taxRows.push(rw('Tax-exempt status', 'Reseller'));
      taxRows.push(rwf('Resale certificate', 'tax_certificate', uploads));
      taxRows.push(rw('Sales Tax ID', d.tax_id));
      taxRows.push(rw('Resale state(s)', d.resale_states));
    } else if (d.tax_exempt_type === 'nonprofit') {
      taxRows.push(rw('Tax-exempt status', '501(c)(3) Nonprofit'));
      taxRows.push(rwf('501(c)(3) letter', 'nonprofit_document', uploads));
      taxRows.push(rw('EIN', d.ein));
    } else if (d.tax_exempt_type === 'no') {
      taxRows.push(rw('Tax-exempt status', 'Not applying \u2014 standard sales tax'));
    } else {
      taxRows.push(rw('Tax ID / VAT', d.tax_id_intl));
      taxRows.push(rwf('Business registration', 'intl_document', uploads));
    }
    html += rs('Tax Information', taxRows);
    html += rs('Consent', [rw('Terms accepted', d.terms_accepted), rw('Final sale acknowledged', d.final_sale_ack)]);
    re.innerHTML = html || '<p>No data to review.</p>';
  }
  function rs(t, rows) { var inner = rows.filter(Boolean).join(''); if (!inner) return ''; return '<div class="wholesale-review__section"><h3 class="wholesale-review__section-title">' + esc(t) + '</h3><div class="wholesale-review__section-content">' + inner + '</div></div>'; }
  function rw(l, v) { if (!v) return ''; return '<p><strong>' + esc(l) + ':</strong> ' + esc(v) + '</p>'; }
  function rwf(label, uploadKey, uploads) {
    var f = uploads[uploadKey];
    if (f && f.url) return '<p><strong>' + esc(label) + ':</strong> <a href="' + esc(f.url) + '" target="_blank" rel="noopener">' + esc(f.name) + ' \u2713</a></p>';
    return '<p><strong>' + esc(label) + ':</strong> Not uploaded</p>';
  }

  /* ============================== DRAFT ============================== */
  var _st = null;
  function saveDraftDebounced(f, s, n) { clearTimeout(_st); _st = setTimeout(function() { saveDraft(f, s, n); }, 1000); }
  function saveDraft(formEl, sid, noteEl) {
    try {
      var d = {};
      formEl.querySelectorAll('input, select, textarea').forEach(function(el) { var n = el.name; if (!n || el.type === 'file') return; d[n] = el.type === 'checkbox' ? el.checked : el.value; });
      var ci = document.getElementById('wholesale-country-' + sid);
      if (ci) d['__country_display'] = ci.value;
      var ap = document.querySelector('.wholesale-panel:not([hidden])');
      if (ap) d['__step'] = ap.dataset.panel;
      localStorage.setItem(DRAFT_KEY + '_' + sid, JSON.stringify(d));
      if (noteEl) noteEl.textContent = 'Draft saved at ' + new Date().toLocaleTimeString();
    } catch(e) {}
  }
  function restoreDraft(formEl, sid, noteEl, state) {
    try {
      var raw = localStorage.getItem(DRAFT_KEY + '_' + sid);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (!d) return;
      formEl.querySelectorAll('input, select, textarea').forEach(function(el) { var n = el.name; if (!n || el.type === 'file') return; if (n in d) { if (el.type === 'checkbox') el.checked = !!d[n]; else el.value = d[n] || ''; } });
      var ci = document.getElementById('wholesale-country-' + sid);
      if (ci && d['__country_display']) ci.value = d['__country_display'];
      if (d['__step']) state.currentStep = parseInt(d['__step'], 10) || 1;
      var bts = document.getElementById('wholesale-business-type-' + sid), btow = document.getElementById('wholesale-business-type-other-wrap-' + sid);
      if (bts && btow) btow.hidden = bts.value !== 'other';
      var rs2 = document.getElementById('wholesale-referral-' + sid), row = document.getElementById('wholesale-referral-other-wrap-' + sid);
      if (rs2 && row) row.hidden = rs2.value !== 'other';
      if (noteEl) noteEl.textContent = 'Draft restored. Continue where you left off.';
    } catch(e) {}
  }
  function clearDraft(sid) { try { localStorage.removeItem(DRAFT_KEY + '_' + sid); } catch(e) {} }

  function esc(s) { if (s == null) return ''; var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  window.WholesaleStepper = { init: init };
})();
