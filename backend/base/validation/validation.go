// Package validation holds the error type of input validation: one message per field, so the
// web interface can show each message next to its input. The API answers these errors with 422
// and the messages in "fields".
package validation

import (
	"fmt"
	"maps"
	"slices"
	"strings"
	"unicode/utf8"

	k8svalidation "k8s.io/apimachinery/pkg/util/validation"
)

// Error is implemented by every validation error with field messages (Errors and the field errors of the app).
type Error interface {
	error
	Fields() map[string]string
}

// Errors maps a field name of the request ("username", "brandName") to a message.
type Errors map[string]string

// Field is the validation error of a single field.
func Field(field string, err error) Errors { return Errors{field: err.Error()} }

// Require notes a required field without a value.
func (e Errors) Require(field string, set bool) {
	if !set {
		e[field] = "is required"
	}
}

// MaxLength notes a field longer than n characters.
func (e Errors) MaxLength(field, value string, n int) {
	if utf8.RuneCountInString(value) > n {
		e[field] = fmt.Sprintf("must be at most %d characters", n)
	}
}

// OneOf notes a set field whose value is none of allowed.
func (e Errors) OneOf(field, value string, allowed ...string) {
	if value != "" && !slices.Contains(allowed, value) {
		e[field] = "must be one of: " + strings.Join(allowed, ", ")
	}
}

// DNSLabel notes a value that is no DNS label (a host name, a namespace typed in, a name that becomes a label): at most
// 63 lower case letters, digits and dashes.
func (e Errors) DNSLabel(field, value string) {
	if len(k8svalidation.IsDNS1123Label(value)) > 0 {
		e[field] = "Lower case letters, digits and dashes."
	}
}

// DNSSubdomain notes a value that is no DNS subdomain (the name of most Kubernetes objects): lower case letters,
// digits, dashes and dots.
func (e Errors) DNSSubdomain(field, value string) {
	if len(k8svalidation.IsDNS1123Subdomain(value)) > 0 {
		e[field] = "Lower case letters, digits, dashes and dots."
	}
}

// Namespace notes a value that is no namespace name; forms offer the namespaces to pick from.
func (e Errors) Namespace(field, value string) {
	if len(k8svalidation.IsDNS1123Label(value)) > 0 {
		e[field] = "Pick a namespace."
	}
}

// Fields returns the messages per field.
func (e Errors) Fields() map[string]string { return e }

// Error names the first field (sorted) and how many more there are.
func (e Errors) Error() string { return Summary(e, func(field string) string { return field }) }

// OrNil returns nil when no field has an error, so a validator can end with `return errs.OrNil()`.
func (e Errors) OrNil() error {
	if len(e) == 0 {
		return nil
	}
	return e
}

// Summary is the one-line form of field messages, e.g. "username: must be … (and 3 more)";
// label turns a field name into what the user sees.
func Summary(fields map[string]string, label func(string) string) string {
	keys := slices.Sorted(maps.Keys(fields))
	if len(keys) == 0 {
		return "invalid input"
	}
	msg := fmt.Sprintf("%s: %s", label(keys[0]), fields[keys[0]])
	if len(keys) > 1 {
		msg += fmt.Sprintf(" (and %d more)", len(keys)-1)
	}
	return msg
}
